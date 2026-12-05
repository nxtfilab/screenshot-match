import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState, type FormEvent } from "react";

import { Field, NativeSelect, Notice, Page, PageError, pageHead, PageHeader, PageNotFound, Panel, PriorityTag, StatusPill } from "@/components/ops";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useStatusChange, type ActionNotice } from "@/hooks/use-status-change";
import { supabase } from "@/integrations/supabase/client";
import { describeError, fmtDate, fmtDateTime, humanize } from "@/lib/format";
import type { TaskAttachment, TaskDetail } from "@/lib/ops-models";
import { activityQuery, directoryQuery, taskQuery } from "@/lib/ops-queries";
import { canDeleteAttachment, fmtBytes, summarizeChange } from "@/lib/ops-rules";
import { STATUS_LABEL, TASK_STATUSES, type Access, type TaskStatus } from "@/lib/ops-types";
import { addAttachment, addComment, deleteAttachment, softDeleteTask } from "@/lib/ops.functions";

const layout = getRouteApi("/_authenticated");

const TABS = ["comments", "attachments", "activity"] as const;
type Tab = (typeof TABS)[number];
const BUCKET = "task-attachments";
const MAX_FILE_BYTES = 26_214_400; // 25 MB, the limit the server accepts

export const Route = createFileRoute("/_authenticated/tasks/$taskId")({
  // The open tab lives in the URL so a link can point straight at it.
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => {
    const tab = TABS.find((t) => t === s["tab"]);
    return tab && tab !== "comments" ? { tab } : {};
  },
  head: () => pageHead("Task", "Task detail."),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(taskQuery(params.taskId)),
      context.queryClient.ensureQueryData(directoryQuery()),
    ]);
  },
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
  component: TaskPage,
});

function TaskPage() {
  const { taskId } = Route.useParams();
  const { tab = "comments" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { access } = layout.useRouteContext();
  const { data } = useSuspenseQuery(taskQuery(taskId));
  const { data: people } = useSuspenseQuery(directoryQuery());
  const { change, pending, notice } = useStatusChange(access.display_name);
  const isAdmin = access.roles.includes("admin");
  const canEdit = isAdmin || access.roles.includes("manager");
  const t = data.task;
  const nameOf = (id: string | null) => (id ? (people.find((p) => p.id === id)?.display_name ?? "Unknown account") : "System");

  return (
    <Page className="max-w-3xl">
      <Link to="/tasks" className="text-sm text-muted-foreground underline underline-offset-4">
        ← All tasks
      </Link>
      <div className="mt-3">
        <PageHeader eyebrow={t.code ?? "Task"} title={t.title} actions={<StatusPill status={t.status} label={STATUS_LABEL[t.status as TaskStatus]} />} />
      </div>
      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      <Panel>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          {canEdit ? (
            <Field label="Status" htmlFor="task-status">
              <NativeSelect id="task-status" value={t.status} disabled={pending} onChange={(e) => change({ taskId, status: e.target.value as TaskStatus })}>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Priority</dt>
            <dd className="mt-1"><PriorityTag priority={t.priority} /></dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Owner</dt>
            <dd className="mt-1">{t.owner_label ?? "Unassigned"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-muted-foreground">Due date</dt>
            <dd className="mt-1">{fmtDate(t.due_date)}</dd>
          </div>
        </dl>
        {t.description ? <p className="mt-4 whitespace-pre-wrap text-sm">{t.description}</p> : null}
      </Panel>

      <Tabs
        value={tab}
        onValueChange={(v) => {
          const next = TABS.find((x) => x === v);
          void navigate({ to: ".", replace: true, resetScroll: false, search: next && next !== "comments" ? { tab: next } : {} });
        }}
        className="mt-4"
      >
        <TabsList>
          <TabsTrigger value="comments">Comments ({data.comments.length})</TabsTrigger>
          <TabsTrigger value="attachments">Attachments ({data.attachments.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="comments">
          <CommentsTab taskId={taskId} detail={data} nameOf={nameOf} />
        </TabsContent>
        <TabsContent value="attachments">
          <AttachmentsTab taskId={taskId} detail={data} nameOf={nameOf} access={access} />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityTab taskId={taskId} nameOf={nameOf} />
        </TabsContent>
      </Tabs>

      {isAdmin ? <DeleteTask taskId={taskId} title={t.title} /> : null}
    </Page>
  );
}

type NameOf = (id: string | null) => string;

function CommentsTab({ taskId, detail, nameOf }: { taskId: string; detail: TaskDetail; nameOf: NameOf }) {
  const qc = useQueryClient();
  const add = useServerFn(addComment);
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<ActionNotice>(null);
  const mutation = useMutation({
    mutationFn: (text: string) => add({ data: { taskId, body: text } }),
    onSuccess: () => {
      setBody("");
      setNotice({ kind: "ok", text: "Comment added." });
      void qc.invalidateQueries({ queryKey: ["task", taskId] });
      void qc.invalidateQueries({ queryKey: ["activity"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
    onError: (e) => setNotice({ kind: "error", text: describeError(e) }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const text = body.trim();
    if (text.length === 0) {
      setNotice({ kind: "error", text: "Write a comment before submitting." });
      return;
    }
    mutation.mutate(text);
  }

  return (
    <Panel>
      {detail.comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      ) : (
        <ul className="divide-y text-sm">
          {detail.comments.map((c) => (
            <li key={c.id} className="py-3 first:pt-0">
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{nameOf(c.author_id)}</span> · {fmtDateTime(c.created_at)}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="mt-4 grid gap-2 border-t pt-4">
        <Label htmlFor="new-comment">Add a comment</Label>
        <Textarea id="new-comment" rows={3} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} />
        {notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : null}
        <div>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Submitting…" : "Submit"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function AttachmentsTab({ taskId, detail, nameOf, access }: { taskId: string; detail: TaskDetail; nameOf: NameOf; access: Access }) {
  const qc = useQueryClient();
  const record = useServerFn(addAttachment);
  const remove = useServerFn(deleteAttachment);
  const input = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<ActionNotice>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["task", taskId] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
    void qc.invalidateQueries({ queryKey: ["audit"] });
  };

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > MAX_FILE_BYTES) throw new Error("[VALIDATION] The file is larger than 25 MB");
      const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-120) || "file";
      // The server only accepts paths inside the task's own folder.
      const filePath = `${taskId}/${crypto.randomUUID()}-${safeName}`;
      const stored = await supabase.storage.from(BUCKET).upload(filePath, file, { upsert: false });
      if (stored.error) throw new Error("[FORBIDDEN] The file could not be stored");
      try {
        return await record({ data: { taskId, filePath, fileName: file.name.slice(0, 255), fileSize: file.size } });
      } catch (e) {
        // Do not leave a stored file that no record points at.
        await supabase.storage.from(BUCKET).remove([filePath]);
        throw e;
      }
    },
    onMutate: () => setNotice(null),
    onSuccess: (a) => {
      setNotice({ kind: "ok", text: `${a.file_name} uploaded.` });
      refresh();
    },
    onError: (e) => setNotice({ kind: "error", text: describeError(e) }),
  });

  const del = useMutation({
    mutationFn: (a: TaskAttachment) => remove({ data: { attachmentId: a.id } }),
    onMutate: () => setNotice(null),
    onSuccess: (_r, a) => {
      setNotice({ kind: "ok", text: `${a.file_name} deleted.` });
      refresh();
    },
    onError: (e) => setNotice({ kind: "error", text: describeError(e) }),
  });

  const download = useMutation({
    mutationFn: async (a: TaskAttachment) => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.file_path, 60, { download: a.file_name });
      if (error || !data) throw new Error("[NOT_FOUND] This file is no longer available");
      const link = document.createElement("a");
      link.href = data.signedUrl;
      link.rel = "noopener";
      document.body.append(link);
      link.click();
      link.remove();
    },
    onMutate: () => setNotice(null),
    onError: (e) => setNotice({ kind: "error", text: describeError(e) }),
  });

  return (
    <Panel>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">Files up to 25 MB.</p>
        <input
          ref={input}
          type="file"
          className="sr-only"
          aria-label="Choose a file to upload"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload.mutate(file);
          }}
        />
        <Button disabled={upload.isPending} onClick={() => input.current?.click()}>
          {upload.isPending ? "Uploading…" : "Upload"}
        </Button>
      </div>
      {notice ? (
        <div className="mt-3">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      {detail.attachments.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No attachments yet.</p>
      ) : (
        <ul className="mt-4 divide-y border-t text-sm">
          {detail.attachments.map((a) => (
            <li key={a.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="truncate font-medium">{a.file_name}</p>
                <p className="text-xs text-muted-foreground">
                  {fmtBytes(a.file_size)} · {nameOf(a.uploaded_by)} · {fmtDateTime(a.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={download.isPending} onClick={() => download.mutate(a)} aria-label={`Download ${a.file_name}`}>
                  Download
                </Button>
                {canDeleteAttachment(access, a) ? (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" disabled={del.isPending} aria-label={`Delete ${a.file_name}`}>
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete {a.file_name}?</AlertDialogTitle>
                        <AlertDialogDescription>The file is removed for everyone and cannot be restored.</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => del.mutate(a)}>Delete file</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ActivityTab({ taskId, nameOf }: { taskId: string; nameOf: NameOf }) {
  const activity = useQuery(activityQuery("task", taskId, 50));
  return (
    <Panel>
      {activity.isPending ? (
        <p className="text-sm text-muted-foreground">Loading activity…</p>
      ) : activity.isError ? (
        <Notice kind="error">{describeError(activity.error)}</Notice>
      ) : activity.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No activity to show. Changes are recorded from the first edit onwards, and the timeline is visible to admins and managers.
        </p>
      ) : (
        <ol className="grid gap-4 border-l pl-4 text-sm">
          {activity.data.map((a) => (
            <li key={a.id} className="relative">
              <span className="absolute -left-[1.3rem] top-1.5 size-2 rounded-full bg-brand" aria-hidden />
              <p>
                <span className="font-medium">{humanize(a.action)}</span> by {nameOf(a.actor_id)}
              </p>
              <p className="text-xs text-muted-foreground">{fmtDateTime(a.created_at)}</p>
              {a.previous || a.next ? (
                <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{summarizeChange(a.previous, a.next)}</p>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function DeleteTask({ taskId, title }: { taskId: string; title: string }) {
  const qc = useQueryClient();
  const navigate = Route.useNavigate();
  const remove = useServerFn(softDeleteTask);
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => remove({ data: { taskId } }),
    onSuccess: async () => {
      qc.removeQueries({ queryKey: ["task", taskId] });
      await Promise.all(
        [["tasks"], ["milestones"], ["workstreams"], ["integrity"], ["audit"]].map((queryKey) => qc.invalidateQueries({ queryKey })),
      );
      await navigate({ to: "/tasks" });
    },
    onError: (e) => setError(describeError(e)),
  });

  return (
    <section className="mt-6 grid gap-3 rounded-lg border border-destructive/30 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold">Delete this task</h2>
        <p className="text-sm text-muted-foreground">It disappears from lists, boards and counts. The deletion is recorded in the audit log.</p>
        {error ? (
          <div className="mt-2">
            <Notice kind="error">{error}</Notice>
          </div>
        ) : null}
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" disabled={mutation.isPending}>
            Delete Task
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The task is removed from every list, board and count, and the Data integrity check will show one task fewer than the baseline.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => mutation.mutate()}>Delete task</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
