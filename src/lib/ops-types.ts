// Client-safe shared types and constants for the operations workspace.
export const TASK_STATUSES = ["not_started", "in_progress", "blocked", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const ROLES = ["admin", "manager", "member", "viewer"] as const;
export type Role = (typeof ROLES)[number];
export const NOTIFICATION_TYPES = [
  "assignment",
  "status_change",
  "comment",
  "due_soon",
  "overdue",
  "digest",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};
export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const PROGRAMME = { start: "2026-11-23", end: "2027-02-23", name: "90-Day Business Build & Controlled Pilot" };

export type Access = {
  user_id: string;
  email: string;
  display_name: string;
  notification_prefs: Record<string, boolean>;
  roles: Role[];
};

export type TaskRow = {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  owner_id: string | null;
  owner_label: string | null;
  due_date: string | null;
  planned_start: string | null;
  milestone_id: string | null;
  workstream_id: string | null;
  phase: string | null;
  completed_at: string | null;
  updated_at: string;
};

export type ActivityRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  previous_value: unknown;
  new_value: unknown;
  actor_id: string | null;
  created_at: string;
};

/** Error codes the server puts at the start of an error message, e.g. "[FORBIDDEN] ...". */
export type ErrorKind = "forbidden" | "validation" | "unauthenticated" | "not_found" | "network" | "server";

export function classifyError(error: unknown): { kind: ErrorKind; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const m = /^\[([A-Z_]+)\]\s*(.*)$/s.exec(raw);
  if (m) {
    const code = m[1];
    const message = m[2] ?? "";
    if (code === "FORBIDDEN") return { kind: "forbidden", message };
    if (code === "VALIDATION") return { kind: "validation", message };
    if (code === "UNAUTHENTICATED") return { kind: "unauthenticated", message };
    if (code === "NOT_FOUND") return { kind: "not_found", message };
    return { kind: "server", message };
  }
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) {
    return { kind: "network", message: "Network error. Check your connection and try again." };
  }
  return { kind: "server", message: "Something went wrong on the server. Please try again." };
}
