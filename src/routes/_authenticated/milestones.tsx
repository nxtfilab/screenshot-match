import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { EmptyState, Page, PageError, pageHead, PageHeader } from "@/components/ops";
import { Progress } from "@/components/ui/progress";
import { pct } from "@/lib/format";
import { milestonesQuery } from "@/lib/ops-queries";

export const Route = createFileRoute("/_authenticated/milestones")({
  head: () => pageHead("Milestones", "Milestones with task progress."),
  loader: ({ context }) => context.queryClient.ensureQueryData(milestonesQuery()),
  errorComponent: PageError,
  component: ListPage,
});

function ListPage() {
  const { data: rows } = useSuspenseQuery(milestonesQuery());
  return (
    <Page>
      <PageHeader eyebrow="Milestones" title="Milestones" lead="Select a row to see its tasks." />
      {rows.length === 0 ? (
        <EmptyState title="Nothing here yet">The baseline import has not been run.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Code</th>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Tasks complete</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-muted/50">
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.code ?? "—"}</td>
                  <td className="px-3 py-2">
                    <Link to="/tasks" search={{ milestone: r.id }} className="font-medium underline-offset-4 hover:underline">
                      {r.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{r.owner_label ?? "—"}</td>
                  <td className="px-3 py-2">
                    <span className="text-xs text-muted-foreground">
                      {r.done} of {r.total} tasks complete
                    </span>
                    <Progress value={pct(r.done, r.total)} className="mt-1" />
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
