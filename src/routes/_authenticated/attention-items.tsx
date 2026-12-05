import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { EmptyState, Notice, Page, PageError, pageHead, PageHeader, StatusPill } from "@/components/ops";
import { Button } from "@/components/ui/button";
import type { ActionNotice } from "@/hooks/use-status-change";
import { describeError, fmtDate } from "@/lib/format";
import type { AttentionItem } from "@/lib/ops-models";
import { attentionQuery } from "@/lib/ops-queries";
import { canResolveAttention } from "@/lib/ops-rules";
import { resolveAttentionItem } from "@/lib/ops.functions";

const layout = getRouteApi("/_authenticated");

export const Route = createFileRoute("/_authenticated/attention-items")({
  head: () => pageHead("Attention items", "Register of conditions needing management attention."),
  loader: ({ context }) => context.queryClient.ensureQueryData(attentionQuery()),
  errorComponent: PageError,
  component: AttentionPage,
});

function AttentionPage() {
  const { access } = layout.useRouteContext();
  const qc = useQueryClient();
  const { data: items } = useSuspenseQuery(attentionQuery());
  const resolve = useServerFn(resolveAttentionItem);
  const [notice, setNotice] = useState<ActionNotice>(null);
  const [showResolved, setShowResolved] = useState(false);
  const key = attentionQuery().queryKey;

  const mutation = useMutation({
    mutationFn: (item: AttentionItem) => resolve({ data: { itemId: item.id, status: "resolved" } }),
    onMutate: async (item) => {
      setNotice(null);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<AttentionItem[]>(key);
      // The row leaves the open list at once; it comes back if the server refuses.
      if (previous) qc.setQueryData<AttentionItem[]>(key, previous.map((a) => (a.id === item.id ? { ...a, status: "resolved" } : a)));
      return { previous };
    },
    onError: (e, _item, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
      setNotice({ kind: "error", text: describeError(e) });
    },
    onSuccess: (_r, item) => setNotice({ kind: "ok", text: `"${item.condition}" resolved.` }),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });

  const resolvedCount = items.filter((a) => a.status === "resolved").length;
  const visible = showResolved ? items : items.filter((a) => a.status !== "resolved");

  return (
    <Page>
      <PageHeader
        eyebrow="Attention"
        title="Attention items"
        lead={`${items.length - resolvedCount} open, ${resolvedCount} resolved.`}
        actions={
          resolvedCount > 0 ? (
            <Button variant="outline" onClick={() => setShowResolved((v) => !v)}>
              {showResolved ? "Hide resolved" : "Show resolved"}
            </Button>
          ) : null
        }
      />
      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      {items.length === 0 ? (
        <EmptyState title="No attention items yet" />
      ) : visible.length === 0 ? (
        <EmptyState title="Nothing needs attention">Every item has been resolved.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Condition</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Due date</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((a) => (
                <tr key={a.id}>
                  <td className="px-3 py-2">
                    <p className="font-medium">{a.condition}</p>
                    {a.detail ? <p className="mt-0.5 text-muted-foreground">{a.detail}</p> : null}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{a.owner_label ?? "Unassigned"}</td>
                  <td className="px-3 py-2 text-muted-foreground">{fmtDate(a.due_date)}</td>
                  <td className="px-3 py-2">
                    <StatusPill status={a.status} />
                  </td>
                  <td className="px-3 py-2 text-right">
                    {canResolveAttention(access, a) ? (
                      <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate(a)}>
                        Resolve
                      </Button>
                    ) : null}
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
