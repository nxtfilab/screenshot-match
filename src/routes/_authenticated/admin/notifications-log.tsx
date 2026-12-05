import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState, Notice, Page, pageHead, PageHeader } from "@/components/ops";
import { describeError, fmtDateTime, humanize } from "@/lib/format";
import { notificationsLogQuery } from "@/lib/ops-queries";

export const Route = createFileRoute("/_authenticated/admin/notifications-log")({
  head: () => pageHead("Notifications log", "Notifications created for every account, and whether they were read and emailed."),
  component: NotificationsLogPage,
});

function NotificationsLogPage() {
  const rows = useQuery(notificationsLogQuery());
  return (
    <Page>
      <PageHeader eyebrow="Admin" title="Notifications log" lead="The 100 most recent notifications across all accounts." />
      {rows.isPending ? (
        <p className="text-sm text-muted-foreground">Loading notifications…</p>
      ) : rows.isError ? (
        <Notice kind="error">{describeError(rows.error)}</Notice>
      ) : rows.data.length === 0 ? (
        <EmptyState title="No notifications have been created yet">
          They appear when tasks are assigned, change status or receive comments, and when the daily reminders run.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[52rem] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Created</th>
                <th className="px-3 py-2 font-medium">Recipient</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Title</th>
                <th className="px-3 py-2 font-medium">Read</th>
                <th className="px-3 py-2 font-medium">Emailed</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.data.map((n) => (
                <tr key={n.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{fmtDateTime(n.created_at)}</td>
                  <td className="px-3 py-2">{n.recipient}</td>
                  <td className="px-3 py-2">{humanize(n.type)}</td>
                  <td className="px-3 py-2 font-medium">{n.title}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{n.read_at ? fmtDateTime(n.read_at) : "Not read"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{n.emailed_at ? fmtDateTime(n.emailed_at) : "Not emailed"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
