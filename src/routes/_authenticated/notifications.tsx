import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell } from "lucide-react";
import { useState } from "react";

import { EmptyState, Notice, Page, PageError, pageHead, PageHeader } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { describeError, humanize } from "@/lib/format";
import type { NotificationRow } from "@/lib/ops-models";
import { notificationsQuery } from "@/lib/ops-queries";
import { groupByDay } from "@/lib/ops-rules";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/ops.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => pageHead("Notifications", "Your notifications for the NxtFi programme workspace."),
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationsQuery()),
  errorComponent: PageError,
  component: NotificationsPage,
});

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

function NotificationsPage() {
  const qc = useQueryClient();
  const router = useRouter();
  const { data: rows } = useSuspenseQuery(notificationsQuery());
  const readFn = useServerFn(markNotificationRead);
  const allFn = useServerFn(markAllNotificationsRead);
  const [error, setError] = useState<string | null>(null);
  const listKey = notificationsQuery().queryKey;

  // The bell in the top bar reads the same "notifications" keys, so it updates with the list.
  const applyRead = (match: (n: NotificationRow) => boolean) => {
    const now = new Date().toISOString();
    qc.setQueryData<NotificationRow[]>(listKey, (prev) => prev?.map((n) => (match(n) && !n.read_at ? { ...n, read_at: now } : n)));
    void qc.invalidateQueries({ queryKey: ["notifications"] });
  };
  const markOne = useMutation({
    mutationFn: (id: string) => readFn({ data: { notificationId: id } }),
    onSuccess: (_r, id) => applyRead((n) => n.id === id),
    onError: (e) => setError(describeError(e)),
  });
  const markAll = useMutation({
    mutationFn: () => allFn(),
    onSuccess: () => applyRead(() => true),
    onError: (e) => setError(describeError(e)),
  });

  const unread = rows.filter((n) => !n.read_at).length;
  const groups = groupByDay(rows);

  function open(n: NotificationRow) {
    setError(null);
    if (!n.read_at) markOne.mutate(n.id);
    if (n.link && n.link.startsWith("/") && !n.link.startsWith("//")) router.history.push(n.link);
  }

  return (
    <Page className="max-w-3xl">
      <PageHeader
        eyebrow="Notifications"
        title="Notifications"
        lead={unread === 0 ? "You are up to date." : `${unread} unread.`}
        actions={
          <Button variant="outline" disabled={unread === 0 || markAll.isPending} onClick={() => markAll.mutate()}>
            Mark all as read
          </Button>
        }
      />
      {error ? (
        <div className="mb-4">
          <Notice kind="error">{error}</Notice>
        </div>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState title="No notifications yet">
          Assignments, status changes, comments and due-date reminders for your tasks appear here.
        </EmptyState>
      ) : (
        <div className="grid gap-6">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="mb-2 font-mono text-xs uppercase tracking-widest text-muted-foreground">{g.label}</h2>
              <ul className="divide-y overflow-hidden rounded-lg border bg-card">
                {g.items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => open(n)}
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-left outline-hidden hover:bg-muted/50 focus-visible:bg-muted/50"
                    >
                      <span className="relative mt-0.5 shrink-0">
                        <Bell className={cn("size-4", n.read_at ? "text-muted-foreground" : "text-foreground")} />
                        {!n.read_at ? <span className="absolute -right-1 -top-1 size-2 rounded-full bg-brand" aria-hidden /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className={cn("block text-sm", n.read_at ? "text-muted-foreground" : "font-semibold")}>{n.title}</span>
                        {n.body ? <span className="mt-0.5 block text-sm text-muted-foreground">{n.body}</span> : null}
                        <span className="mt-1 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                          {humanize(n.type)}
                          {n.read_at ? "" : " · unread"}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{timeFmt.format(new Date(n.created_at))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
