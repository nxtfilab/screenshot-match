// Client-safe rules shared by the screens: who sees which action, and how lists are grouped and exported.
import { isOverdue } from "./programme";

/** Approve and Reject are offered to admins only, and only while the gate is not already approved. */
export function canDecideGate(roles: readonly string[], gateStatus: string): boolean {
  return roles.includes("admin") && gateStatus !== "approved";
}

/** Resolve is offered to the item's owner or an admin, while the item is still open. */
export function canResolveAttention(
  user: { user_id: string; roles: readonly string[] },
  item: { owner_id: string | null; status: string },
): boolean {
  if (item.status === "resolved") return false;
  return user.roles.includes("admin") || (item.owner_id !== null && item.owner_id === user.user_id);
}

/** An attachment can be removed by the person who uploaded it or by an admin. */
export function canDeleteAttachment(
  user: { user_id: string; roles: readonly string[] },
  attachment: { uploaded_by: string | null },
): boolean {
  return user.roles.includes("admin") || (attachment.uploaded_by !== null && attachment.uploaded_by === user.user_id);
}

const dayLabelFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Groups rows (newest first) under "Today", "Yesterday" or the date, in the reader's own timezone. */
export function groupByDay<T extends { created_at: string }>(rows: readonly T[], now: Date = new Date()): { label: string; items: T[] }[] {
  const today = localDayKey(now);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const yesterday = localDayKey(y);
  const groups: { key: string; label: string; items: T[] }[] = [];
  for (const row of rows) {
    const d = new Date(row.created_at);
    const key = localDayKey(d);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(row);
      continue;
    }
    const label = key === today ? "Today" : key === yesterday ? "Yesterday" : dayLabelFmt.format(d);
    groups.push({ key, label, items: [row] });
  }
  return groups.map(({ label, items }) => ({ label, items }));
}

export function countOverdue(tasks: readonly { status: string; due_date: string | null }[], today: string): number {
  return tasks.filter((t) => isOverdue(t, today)).length;
}

/** Plain-text weekly status, ready to paste into an email or chat. */
export function weeklyStatusText(input: {
  programme: string;
  today: string;
  tasks: readonly { status: string; due_date: string | null }[];
  workstreams: readonly { code: string | null; name: string; total: number; done: number }[];
}): string {
  const { tasks } = input;
  const count = (status: string) => tasks.filter((t) => t.status === status).length;
  const done = count("done");
  const share = tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100);
  const lines = [
    `${input.programme} — weekly status, ${input.today}`,
    "",
    `Tasks complete: ${done} of ${tasks.length} (${share}%)`,
    `In progress: ${count("in_progress")}`,
    `Blocked: ${count("blocked")}`,
    `Not started: ${count("not_started")}`,
    `Overdue: ${countOverdue(tasks, input.today)}`,
    "",
    "Progress by workstream:",
    ...input.workstreams.map((w) => `- ${w.code ? `${w.code} ` : ""}${w.name}: ${w.done} of ${w.total} complete`),
  ];
  return lines.join("\n");
}

function csvCell(value: string): string {
  // A leading =, +, - or @ would run as a formula when the file is opened in a spreadsheet.
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly (string | null)[])[]): string {
  return [headers, ...rows].map((r) => r.map((c) => csvCell(c ?? "")).join(",")).join("\r\n");
}

/** "status: not_started → done" from the JSON text stored with an activity entry. */
export function summarizeChange(previous: string | null, next: string | null): string {
  const parse = (text: string | null): Record<string, unknown> | null => {
    if (!text) return null;
    try {
      const v: unknown = JSON.parse(text);
      return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const show = (v: unknown) => (v === null || v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
  const before = parse(previous);
  const after = parse(next);
  if (!before && !after) return [previous, next].filter(Boolean).join(" → ");
  const keys = Array.from(new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]));
  return keys
    .map((k) => {
      const hasBefore = before !== null && k in before;
      const hasAfter = after !== null && k in after;
      if (hasBefore && hasAfter) return `${k}: ${show(before[k])} → ${show(after[k])}`;
      return `${k}: ${show(hasAfter ? after[k] : before?.[k])}`;
    })
    .join("; ");
}

export function fmtBytes(size: number | null): string {
  if (size === null) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
