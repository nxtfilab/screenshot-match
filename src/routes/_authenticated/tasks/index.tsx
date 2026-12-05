import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useState, type DragEvent } from "react";

import { EmptyState, Field, NativeSelect, Notice, Page, PageError, pageHead, PageHeader, PriorityTag, StatusPill } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStatusChange } from "@/hooks/use-status-change";
import { fmtDate } from "@/lib/format";
import type { Task } from "@/lib/ops-models";
import { directoryQuery, milestonesQuery, tasksQuery, workstreamsQuery } from "@/lib/ops-queries";
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, TASK_STATUSES, type TaskStatus } from "@/lib/ops-types";
import { isOverdue, todayInDubai } from "@/lib/programme";
import { cn } from "@/lib/utils";

const layout = getRouteApi("/_authenticated");

type TaskSearch = {
  view?: "board";
  status?: string;
  priority?: string;
  owner?: string;
  milestone?: string;
  workstream?: string;
  from?: string;
  to?: string;
  q?: string;
};

const KEYS = ["status", "priority", "owner", "milestone", "workstream", "from", "to", "q"] as const;

export const Route = createFileRoute("/_authenticated/tasks/")({
  // Filters live in the URL so a filtered list can be shared and survives a reload.
  validateSearch: (s: Record<string, unknown>): TaskSearch => {
    const out: TaskSearch = {};
    if (s["view"] === "board") out.view = "board";
    for (const key of KEYS) {
      const v = s[key];
      if (typeof v === "string" && v !== "" && v.length <= 100) out[key] = v;
    }
    return out;
  },
  head: () => pageHead("Tasks", "Programme tasks as a list or a status board."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(tasksQuery()),
      context.queryClient.ensureQueryData(milestonesQuery()),
      context.queryClient.ensureQueryData(workstreamsQuery()),
      context.queryClient.ensureQueryData(directoryQuery()),
    ]);
  },
  errorComponent: PageError,
  component: TasksPage,
});

/** Owner filter values: "id:<user id>" for an assigned account, "label:<text>" for a baseline owner name. */
function ownerKey(t: Task): string | null {
  if (t.owner_id) return `id:${t.owner_id}`;
  if (t.owner_label) return `label:${t.owner_label}`;
  return null;
}

function TasksPage() {
  const { access } = layout.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: tasks } = useSuspenseQuery(tasksQuery());
  const { data: milestones } = useSuspenseQuery(milestonesQuery());
  const { data: workstreams } = useSuspenseQuery(workstreamsQuery());
  const { data: people } = useSuspenseQuery(directoryQuery());
  const canEdit = access.roles.includes("admin") || access.roles.includes("manager");
  const { change, notice } = useStatusChange(access.display_name);
  const today = todayInDubai();

  const set = (key: keyof TaskSearch, value: string) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev };
        delete next[key];
        if (value) Object.assign(next, { [key]: value });
        return next;
      },
    });

  const ownerName = (t: Task) => (t.owner_id ? (people.find((p) => p.id === t.owner_id)?.display_name ?? "Unknown user") : (t.owner_label ?? "Unassigned"));
  const labels = [...new Set(tasks.filter((t) => !t.owner_id && t.owner_label).map((t) => t.owner_label as string))].sort();
  const term = search.q?.toLowerCase();
  const visible = tasks.filter(
    (t) =>
      (!search.status || t.status === search.status) &&
      (!search.priority || t.priority === search.priority) &&
      (!search.owner || ownerKey(t) === search.owner) &&
      (!search.milestone || t.milestone_id === search.milestone) &&
      (!search.workstream || t.workstream_id === search.workstream) &&
      (!search.from || (t.due_date !== null && t.due_date >= search.from)) &&
      (!search.to || (t.due_date !== null && t.due_date <= search.to)) &&
      (!term || t.title.toLowerCase().includes(term) || (t.code ?? "").toLowerCase().includes(term)),
  );
  const filtered = KEYS.some((k) => search[k]);
  const board = search.view === "board";

  return (
    <Page>
      <PageHeader
        eyebrow="Tasks"
        title="Programme tasks"
        lead={`${visible.length} of ${tasks.length} tasks shown`}
        actions={
          <div className="inline-flex rounded-md border bg-card p-0.5" role="group" aria-label="View">
            <Button size="sm" variant={board ? "ghost" : "secondary"} onClick={() => set("view", "")} aria-pressed={!board}>
              List
            </Button>
            <Button size="sm" variant={board ? "secondary" : "ghost"} onClick={() => set("view", "board")} aria-pressed={board}>
              Board
            </Button>
          </div>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg border bg-card p-3 md:grid-cols-4">
        <div className="col-span-2">
          <Field label="Search" htmlFor="f-q">
            <Input id="f-q" className="h-10" placeholder="Title or code" value={search.q ?? ""} onChange={(e) => set("q", e.target.value)} />
          </Field>
        </div>
        <Field label="Status" htmlFor="f-status">
          <NativeSelect id="f-status" value={search.status ?? ""} onChange={(e) => set("status", e.target.value)}>
            <option value="">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Priority" htmlFor="f-priority">
          <NativeSelect id="f-priority" value={search.priority ?? ""} onChange={(e) => set("priority", e.target.value)}>
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Owner" htmlFor="f-owner">
          <NativeSelect id="f-owner" value={search.owner ?? ""} onChange={(e) => set("owner", e.target.value)}>
            <option value="">All owners</option>
            {people.map((p) => (
              <option key={p.id} value={`id:${p.id}`}>
                {p.display_name}
              </option>
            ))}
            {labels.map((l) => (
              <option key={l} value={`label:${l}`}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Milestone" htmlFor="f-milestone">
          <NativeSelect id="f-milestone" value={search.milestone ?? ""} onChange={(e) => set("milestone", e.target.value)}>
            <option value="">All milestones</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} · {m.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Workstream" htmlFor="f-workstream">
          <NativeSelect id="f-workstream" value={search.workstream ?? ""} onChange={(e) => set("workstream", e.target.value)}>
            <option value="">All workstreams</option>
            {workstreams.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} · {w.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due from" htmlFor="f-from">
            <Input id="f-from" type="date" className="h-10 px-2" value={search.from ?? ""} onChange={(e) => set("from", e.target.value)} />
          </Field>
          <Field label="Due to" htmlFor="f-to">
            <Input id="f-to" type="date" className="h-10 px-2" value={search.to ?? ""} onChange={(e) => set("to", e.target.value)} />
          </Field>
        </div>
        {filtered ? (
          <div className="col-span-2 md:col-span-4">
            <Button asChild variant="outline" size="sm">
              <Link to="/tasks" search={board ? { view: "board" } : {}}>
                Clear filters
              </Link>
            </Button>
          </div>
        ) : null}
      </div>

      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}

      {tasks.length === 0 ? (
        <EmptyState title="No tasks yet">
          The baseline import has not been run. Go to{" "}
          <Link to="/admin/data-integrity" className="underline underline-offset-4">
            /admin/data-integrity
          </Link>
          .
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState title="No tasks match these filters" />
      ) : board ? (
        <Board tasks={visible} canEdit={canEdit} ownerName={ownerName} today={today} onMove={(taskId, status) => change({ taskId, status })} />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Code</th>
                <th className="px-3 py-2 font-medium">Task</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Due</th>
                <th className="px-3 py-2 font-medium">Priority</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((t) => (
                <tr key={t.id} className="hover:bg-muted/50">
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-muted-foreground">{t.code ?? "—"}</td>
                  <td className="px-3 py-2">
                    <Link to="/tasks/$taskId" params={{ taskId: t.id }} className="font-medium underline-offset-4 hover:underline">
                      {t.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{ownerName(t)}</td>
                  <td className={cn("whitespace-nowrap px-3 py-2", isOverdue(t, today) ? "font-medium text-destructive" : "text-muted-foreground")}>
                    {fmtDate(t.due_date)}
                  </td>
                  <td className="px-3 py-2">
                    <PriorityTag priority={t.priority} />
                  </td>
                  <td className="px-3 py-2">
                    <StatusPill status={t.status} label={STATUS_LABEL[t.status as TaskStatus]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}

function Board({
  tasks,
  canEdit,
  ownerName,
  today,
  onMove,
}: {
  tasks: Task[];
  canEdit: boolean;
  ownerName: (t: Task) => string;
  today: string;
  onMove: (taskId: string, status: TaskStatus) => void;
}) {
  const [over, setOver] = useState<TaskStatus | null>(null);

  function drop(e: DragEvent, status: TaskStatus) {
    e.preventDefault();
    setOver(null);
    const taskId = e.dataTransfer.getData("text/plain");
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== status) onMove(taskId, status);
  }

  return (
    <div className="overflow-x-auto pb-2">
      {!canEdit ? <p className="mb-3 text-sm text-muted-foreground">Read-only: only admins and managers can move tasks.</p> : null}
      <div className="grid min-w-[60rem] grid-cols-4 gap-3">
        {TASK_STATUSES.map((status) => {
          const column = tasks.filter((t) => t.status === status);
          return (
            <section
              key={status}
              aria-label={STATUS_LABEL[status]}
              data-testid={`column-${status}`}
              onDragOver={canEdit ? (e) => { e.preventDefault(); setOver(status); } : undefined}
              onDragLeave={canEdit ? () => setOver((c) => (c === status ? null : c)) : undefined}
              onDrop={canEdit ? (e) => drop(e, status) : undefined}
              className={cn("min-w-0 rounded-lg border bg-muted/40 p-2", over === status && "ring-2 ring-ring")}
            >
              <h2 className="flex items-center justify-between px-1 pb-2 text-sm font-semibold">
                {STATUS_LABEL[status]}
                <span className="font-mono text-xs font-normal text-muted-foreground">{column.length}</span>
              </h2>
              <ul className="grid gap-2">
                {column.map((t) => (
                  <li
                    key={t.id}
                    draggable={canEdit}
                    onDragStart={canEdit ? (e) => { e.dataTransfer.setData("text/plain", t.id); e.dataTransfer.effectAllowed = "move"; } : undefined}
                    className={cn("rounded-md border bg-card p-2.5 text-sm shadow-xs", canEdit && "cursor-grab active:cursor-grabbing")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-muted-foreground">{t.code ?? ""}</span>
                      <PriorityTag priority={t.priority} />
                    </div>
                    <Link to="/tasks/$taskId" params={{ taskId: t.id }} className="mt-1 block font-medium leading-snug underline-offset-4 hover:underline">
                      {t.title}
                    </Link>
                    <p className="mt-1.5 truncate text-xs text-muted-foreground">
                      {ownerName(t)} · <span className={isOverdue(t, today) ? "font-medium text-destructive" : ""}>{fmtDate(t.due_date)}</span>
                    </p>
                    {canEdit ? (
                      <select
                        aria-label={`Status of ${t.code ?? t.title}`}
                        value={t.status}
                        onChange={(e) => onMove(t.id, e.target.value as TaskStatus)}
                        className="mt-2 h-8 w-full rounded border border-input bg-background px-1.5 text-xs"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
