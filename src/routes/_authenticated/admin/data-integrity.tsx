import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { Notice, Page, pageHead, PageHeader, StatusPill } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/format";
import { integrityQuery } from "@/lib/ops-queries";
import { runBaselineImport, runDailyReminders } from "@/lib/ops.functions";

export const Route = createFileRoute("/_authenticated/admin/data-integrity")({
  head: () => pageHead("Data integrity", "Live record counts against the baseline workbook."),
  component: DataIntegrityPage,
});

function DataIntegrityPage() {
  const qc = useQueryClient();
  const rows = useQuery(integrityQuery());
  const importFn = useServerFn(runBaselineImport);
  const remindFn = useServerFn(runDailyReminders);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const onError = (e: unknown) => setNotice({ kind: "error", text: describeError(e) });
  const runImport = useMutation({
    mutationFn: () => importFn(),
    onSuccess: (r) => {
      setNotice({ kind: "ok", text: `Baseline import: ${r.status}. ${JSON.stringify(r.inserted)}` });
      void qc.invalidateQueries();
    },
    onError,
  });
  const runReminders = useMutation({
    mutationFn: () => remindFn(),
    onSuccess: (r) => setNotice({ kind: "ok", text: `Reminders for ${r.date}: ${r.due_soon} due soon, ${r.overdue} overdue, ${r.digest} digests.` }),
    onError,
  });

  return (
    <Page>
      <PageHeader
        eyebrow="Admin"
        title="Data integrity"
        lead="Live counts compared with the baseline workbook."
        actions={
          <>
            <Button variant="outline" disabled={runImport.isPending} onClick={() => runImport.mutate()}>
              Run baseline import
            </Button>
            <Button variant="outline" disabled={runReminders.isPending} onClick={() => runReminders.mutate()}>
              Run daily reminders now
            </Button>
          </>
        }
      />
      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      {rows.isPending ? (
        <p className="text-sm text-muted-foreground">Loading counts…</p>
      ) : rows.isError ? (
        <Notice kind="error">{describeError(rows.error)}</Notice>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[28rem] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Table</th>
                <th className="px-3 py-2 font-medium">Live count</th>
                <th className="px-3 py-2 font-medium">Baseline expected</th>
                <th className="px-3 py-2 font-medium">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.data.map((r) => (
                <tr key={r.table}>
                  <td className="px-3 py-2 font-medium">{r.label}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{r.actual}</td>
                  <td className="px-3 py-2 font-mono tabular-nums">{r.expected}</td>
                  <td className="px-3 py-2">
                    <StatusPill status={r.actual === r.expected ? "pass" : "variance"} label={r.actual === r.expected ? "PASS" : "VARIANCE"} />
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
