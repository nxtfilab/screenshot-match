import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { EmptyState, Field, NativeSelect, Notice, Page, pageHead, PageHeader } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { describeError, fmtDateTime, humanize } from "@/lib/format";
import type { AuditFilters } from "@/lib/ops-models";
import { auditQuery, directoryQuery } from "@/lib/ops-queries";
import { summarizeChange, toCsv } from "@/lib/ops-rules";

type AuditSearch = { entity?: string; action?: string; actor?: string };
const KEYS = ["entity", "action", "actor"] as const;

export const Route = createFileRoute("/_authenticated/admin/audit-log")({
  // Filters live in the URL so a filtered log can be shared and survives a reload.
  validateSearch: (s: Record<string, unknown>): AuditSearch => {
    const out: AuditSearch = {};
    for (const key of KEYS) {
      const v = s[key];
      if (typeof v === "string" && v !== "" && v.length <= 60) out[key] = v;
    }
    return out;
  },
  head: () => pageHead("Audit log", "Every recorded change in the workspace."),
  component: AuditLogPage,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function AuditLogPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filters: AuditFilters = {};
  if (search.entity) filters.entityType = search.entity;
  if (search.action) filters.action = search.action;
  if (search.actor && UUID.test(search.actor)) filters.actorId = search.actor;

  const rows = useQuery(auditQuery(filters));
  // The unfiltered log supplies the choices offered in the filters.
  const all = useQuery(auditQuery({}));
  const people = useQuery(directoryQuery());
  const nameOf = (id: string | null) => (id ? (people.data?.find((p) => p.id === id)?.display_name ?? "Unknown account") : "System");

  const distinct = (pick: (a: { entity_type: string; action: string; actor_id: string | null }) => string | null) =>
    Array.from(new Set((all.data ?? []).map(pick).filter((v): v is string => v !== null))).sort();
  const entities = distinct((a) => a.entity_type);
  const actions = distinct((a) => a.action);
  const actors = distinct((a) => a.actor_id);

  const set = (key: keyof AuditSearch, value: string) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev };
        if (value) next[key] = value;
        else delete next[key];
        return next;
      },
    });

  function download() {
    if (!rows.data) return;
    const csv = toCsv(
      ["time_utc", "actor", "actor_id", "entity_type", "entity_id", "action", "previous", "next"],
      rows.data.map((a) => [a.created_at, nameOf(a.actor_id), a.actor_id, a.entity_type, a.entity_id, a.action, a.previous, a.next]),
    );
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `nxtfi-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const filtered = Boolean(search.entity ?? search.action ?? search.actor);

  return (
    <Page>
      <PageHeader
        eyebrow="Admin"
        title="Audit log"
        lead="Newest first. The download contains the rows shown with the current filters."
        actions={
          <Button variant="outline" disabled={!rows.data || rows.data.length === 0} onClick={download}>
            Download CSV
          </Button>
        }
      />
      <div className="mb-4 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-3">
        <Field label="Record type" htmlFor="audit-entity">
          <NativeSelect id="audit-entity" value={search.entity ?? ""} onChange={(e) => set("entity", e.target.value)}>
            <option value="">All record types</option>
            {(search.entity && !entities.includes(search.entity) ? [search.entity, ...entities] : entities).map((v) => (
              <option key={v} value={v}>
                {humanize(v)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Action" htmlFor="audit-action">
          <NativeSelect id="audit-action" value={search.action ?? ""} onChange={(e) => set("action", e.target.value)}>
            <option value="">All actions</option>
            {(search.action && !actions.includes(search.action) ? [search.action, ...actions] : actions).map((v) => (
              <option key={v} value={v}>
                {humanize(v)}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Actor" htmlFor="audit-actor">
          <NativeSelect id="audit-actor" value={search.actor ?? ""} onChange={(e) => set("actor", e.target.value)}>
            <option value="">Everyone</option>
            {(search.actor && !actors.includes(search.actor) ? [search.actor, ...actors] : actors).map((v) => (
              <option key={v} value={v}>
                {nameOf(v)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      {rows.isPending ? (
        <p className="text-sm text-muted-foreground">Loading the audit log…</p>
      ) : rows.isError ? (
        <Notice kind="error">{describeError(rows.error)}</Notice>
      ) : rows.data.length === 0 ? (
        <EmptyState title={filtered ? "No entries match these filters" : "No entries yet"}>
          {filtered ? "Clear a filter to see more." : "Changes appear here as they happen."}
        </EmptyState>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted-foreground">
            {rows.data.length} {rows.data.length === 1 ? "entry" : "entries"}
            {rows.data.length >= 1000 ? " (the newest 1,000)" : ""}
          </p>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Time</th>
                  <th className="px-3 py-2 font-medium">Actor</th>
                  <th className="px-3 py-2 font-medium">Record type</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.data.map((a) => (
                  <tr key={a.id} className="align-top">
                    <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{fmtDateTime(a.created_at)}</td>
                    <td className="px-3 py-2">{nameOf(a.actor_id)}</td>
                    <td className="px-3 py-2">{humanize(a.entity_type)}</td>
                    <td className="px-3 py-2 font-medium">{humanize(a.action)}</td>
                    <td className="max-w-md break-words px-3 py-2 font-mono text-xs text-muted-foreground">
                      {summarizeChange(a.previous, a.next) || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Page>
  );
}
