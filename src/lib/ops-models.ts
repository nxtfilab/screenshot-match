// Client-safe row shapes returned by the server functions in ops.functions.ts.
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];

export type Task = Tables["tasks"]["Row"];
export type Milestone = Tables["milestones"]["Row"];
export type Workstream = Tables["workstreams"]["Row"];
export type StageGate = Tables["stage_gates"]["Row"];
export type AttentionItem = Tables["attention_items"]["Row"];
export type TaskComment = Tables["task_comments"]["Row"];
export type TaskAttachment = Tables["task_attachments"]["Row"];
export type NotificationRow = Tables["notifications"]["Row"];

export type Progress = { total: number; done: number };
export type MilestoneWithProgress = Milestone & Progress;
export type WorkstreamWithProgress = Workstream & Progress;

/** activity_log row with its JSON columns serialised to text, so it crosses the server boundary as plain data. */
export type Activity = {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  previous: string | null;
  next: string | null;
  actor_id: string | null;
  created_at: string;
};

export type DirectoryEntry = { id: string; display_name: string };

export type TaskDetail = { task: Task; comments: TaskComment[]; attachments: TaskAttachment[] };

export type StatusChangeResult = {
  changed: boolean;
  task: Task;
  actor_name: string | null;
  server_time: string;
};

export type IntegrityRow = { table: string; label: string; actual: number; expected: number };
export type ImportCounts = Record<string, number>;
export type ImportResult = { status: string; inserted: ImportCounts };
export type ReminderResult = { date: string; due_soon: number; overdue: number; digest: number };

export type UserRow = { id: string; email: string; display_name: string; created_at: string; roles: string[] };

export type NotificationLogRow = {
  id: string;
  user_id: string;
  recipient: string;
  type: string;
  title: string;
  link: string | null;
  read_at: string | null;
  emailed_at: string | null;
  created_at: string;
};

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  notification_prefs: Record<string, boolean>;
};

export type TaskFilters = {
  status?: string;
  priority?: string;
  ownerId?: string;
  milestoneId?: string;
  workstreamId?: string;
  dueFrom?: string;
  dueTo?: string;
  search?: string;
};

export type AuditFilters = { entityType?: string; action?: string; actorId?: string; limit?: number };
