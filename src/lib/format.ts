import { classifyError } from "./ops-types";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "23 Feb 2027" for a YYYY-MM-DD date or a timestamp; an em dash when empty. */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isNaN(d.getTime()) ? "—" : dateFmt.format(d);
}

/** "01 Dec 2026, 10:46" in the reader's own timezone. */
export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : dateTimeFmt.format(d);
}

/** One distinct, readable sentence per failure kind. */
export function describeError(error: unknown): string {
  const { kind, message } = classifyError(error);
  switch (kind) {
    case "forbidden":
      return `403 Forbidden — ${message || "you do not have permission to do this"}.`.replace(/\.\.$/, ".");
    case "validation":
      return `Not saved — ${message || "check the values and try again"}.`.replace(/\.\.$/, ".");
    case "unauthenticated":
      return "Your session has ended. Sign in again to continue.";
    case "not_found":
      return message || "This record no longer exists.";
    case "network":
      return "Could not reach the server. Check your connection and try again.";
    default:
      return "The server could not complete this. Nothing was changed; please try again.";
  }
}

export function humanize(value: string): string {
  const s = value.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function pct(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}
