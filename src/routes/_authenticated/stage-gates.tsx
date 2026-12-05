import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { EmptyState, Notice, Page, PageError, pageHead, PageHeader, Panel, StatusPill } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionNotice } from "@/hooks/use-status-change";
import { describeError, fmtDate, fmtDateTime } from "@/lib/format";
import type { StageGate } from "@/lib/ops-models";
import { stageGatesQuery } from "@/lib/ops-queries";
import { canDecideGate } from "@/lib/ops-rules";
import { decideStageGate } from "@/lib/ops.functions";

const layout = getRouteApi("/_authenticated");

export const Route = createFileRoute("/_authenticated/stage-gates")({
  head: () => pageHead("Stage Gates", "Stage gates, their evidence and approval status."),
  loader: ({ context }) => context.queryClient.ensureQueryData(stageGatesQuery()),
  errorComponent: PageError,
  component: StageGatesPage,
});

function StageGatesPage() {
  const { access } = layout.useRouteContext();
  const qc = useQueryClient();
  const { data: gates } = useSuspenseQuery(stageGatesQuery());
  const decide = useServerFn(decideStageGate);
  const [notice, setNotice] = useState<ActionNotice>(null);
  const [rejecting, setRejecting] = useState<StageGate | null>(null);
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: (v: { gate: StageGate; status: "approved" | "rejected"; reason?: string }) =>
      decide({ data: { gateId: v.gate.id, status: v.status } }),
    onMutate: () => setNotice(null),
    onSuccess: (_r, v) => {
      const name = `${v.gate.code ?? ""} ${v.gate.title}`.trim();
      setNotice({ kind: "ok", text: `${name} ${v.status}${v.reason ? ` — reason given: ${v.reason}` : ""}.` });
      setRejecting(null);
      setReason("");
      void qc.invalidateQueries({ queryKey: ["stage-gates"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
    onError: (e) => {
      setRejecting(null);
      setNotice({ kind: "error", text: describeError(e) });
    },
  });

  return (
    <Page>
      <PageHeader eyebrow="Stage Gates" title="Stage gates" lead="Approval is recorded explicitly; it is never inferred from a date." />
      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      {gates.length === 0 ? (
        <EmptyState title="No stage gates yet" />
      ) : (
        <div className="grid gap-4">
          {gates.map((g) => (
            <Panel key={g.id} title={`${g.code ?? ""} ${g.title}`.trim()} action={<StatusPill status={g.status} />}>
              <p className="text-sm">{g.question ?? "—"}</p>
              <p className="mt-3 text-xs font-medium text-muted-foreground">Evidence required</p>
              <p className="mt-1 text-sm">{g.evidence_required ?? "—"}</p>
              <p className="mt-3 text-xs text-muted-foreground">
                Target {fmtDate(g.target_date)}
                {g.status === "approved" && g.approved_at ? ` · approved ${fmtDateTime(g.approved_at)}` : ""}
              </p>
              {canDecideGate(access.roles, g.status) ? (
                <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                  <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ gate: g, status: "approved" })}>
                    Approve
                  </Button>
                  {g.status !== "rejected" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={mutation.isPending}
                      onClick={() => {
                        setReason("");
                        setRejecting(g);
                      }}
                    >
                      Reject
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </Panel>
          ))}
        </div>
      )}
      <Dialog open={rejecting !== null} onOpenChange={(open) => (open ? null : setRejecting(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {rejecting ? `${rejecting.code ?? ""} ${rejecting.title}`.trim() : "stage gate"}?</DialogTitle>
            <DialogDescription>The gate is marked rejected and the decision is written to the audit log under your name.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="reject-reason">Reason</Label>
            <Textarea id="reject-reason" rows={4} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
            <p className="text-xs text-muted-foreground">
              A reason is required to confirm. It is shown in the confirmation only; it is not yet kept with the gate or in the audit log.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={reason.trim().length === 0 || mutation.isPending}
              onClick={() => (rejecting ? mutation.mutate({ gate: rejecting, status: "rejected", reason: reason.trim() }) : undefined)}
            >
              {mutation.isPending ? "Rejecting…" : "Reject gate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
