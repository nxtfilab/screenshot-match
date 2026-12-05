import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { EmptyState, Notice, Page, PageError, pageHead, PageHeader, Panel } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { ActionNotice } from "@/hooks/use-status-change";
import { fmtDate, pct } from "@/lib/format";
import { tasksQuery, workstreamsQuery } from "@/lib/ops-queries";
import { countOverdue, weeklyStatusText } from "@/lib/ops-rules";
import { PROGRAMME } from "@/lib/ops-types";
import { todayInDubai } from "@/lib/programme";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => pageHead("Reports", "Progress by workstream, overdue tasks and the weekly status."),
  loader: async ({ context }) => {
    await Promise.all([context.queryClient.ensureQueryData(tasksQuery()), context.queryClient.ensureQueryData(workstreamsQuery())]);
  },
  errorComponent: PageError,
  component: ReportsPage,
});

const chartConfig = {
  done: { label: "Done", color: "var(--success)" },
  open: { label: "Not done", color: "var(--chart-3)" },
} satisfies ChartConfig;

function ReportsPage() {
  const { data: tasks } = useSuspenseQuery(tasksQuery());
  const { data: workstreams } = useSuspenseQuery(workstreamsQuery());
  const [notice, setNotice] = useState<ActionNotice>(null);
  const today = todayInDubai();
  const overdue = countOverdue(tasks, today);
  const done = tasks.filter((t) => t.status === "done").length;
  const chartData = workstreams.map((w, i) => ({ label: w.code ?? `#${i + 1}`, done: w.done, open: w.total - w.done }));
  const statusText = weeklyStatusText({ programme: PROGRAMME.name, today: fmtDate(today), tasks, workstreams });

  async function copy() {
    try {
      await navigator.clipboard.writeText(statusText);
      setNotice({ kind: "ok", text: "Weekly status copied. Paste it into an email or message." });
    } catch {
      setNotice({ kind: "error", text: "Copying was blocked by the browser. Select the text below and copy it by hand." });
    }
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Reports"
        title="Reports"
        lead={`As of ${fmtDate(today)}.`}
        actions={<Button onClick={() => void copy()}>Copy Weekly Status</Button>}
      />
      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-4">
          <Panel title="Overdue">
            <p data-testid="overdue-count" className={cn("font-mono text-6xl font-medium tabular-nums", overdue > 0 ? "text-destructive" : "text-success")}>
              {overdue}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {overdue === 1 ? "task is" : "tasks are"} past the due date and not done.{" "}
              <Link to="/tasks" search={{ to: today }} className="underline underline-offset-4">
                See tasks due by today
              </Link>
            </p>
          </Panel>
          <Panel title="Tasks complete">
            <p className="font-mono text-4xl font-medium tabular-nums">
              {done}
              <span className="text-xl text-muted-foreground"> of {tasks.length}</span>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">{pct(done, tasks.length)}% of all programme tasks.</p>
          </Panel>
        </div>
        <Panel title="Progress by workstream">
          {workstreams.length === 0 ? (
            <EmptyState title="No workstreams yet" />
          ) : (
            <>
              <ChartContainer config={chartConfig} className="aspect-auto h-[26rem] w-full">
                <BarChart data={chartData} layout="vertical" margin={{ left: 0, right: 16, top: 4, bottom: 4 }} accessibilityLayer>
                  <CartesianGrid horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="label" width={56} tickLine={false} axisLine={false} interval={0} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="done" stackId="tasks" fill="var(--color-done)" />
                  <Bar dataKey="open" stackId="tasks" fill="var(--color-open)" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ChartContainer>
              <ul className="mt-4 grid gap-1 text-sm sm:grid-cols-2">
                {workstreams.map((w, i) => (
                  <li key={w.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{w.code ?? `#${i + 1}`}</span>
                    <span className="truncate">{w.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {w.done}/{w.total}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>
      <Panel title="Weekly status" className="mt-4">
        <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed">{statusText}</pre>
      </Panel>
    </Page>
  );
}
