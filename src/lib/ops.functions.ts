import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type {
  Activity,
  DirectoryEntry,
  ImportResult,
  IntegrityRow,
  MilestoneWithProgress,
  NotificationLogRow,
  Profile,
  Progress,
  ReminderResult,
  StatusChangeResult,
  Task,
  TaskAttachment,
  TaskComment,
  TaskDetail,
  UserRow,
  WorkstreamWithProgress,
} from "./ops-models";
import { NOTIFICATION_TYPES, PRIORITIES, ROLES, TASK_STATUSES } from "./ops-types";
import { dispatchEmails, fail, loadAccess, pgFail, requireRoles, type Db } from "./ops.server";
import { requireSupabaseAuth, statusGuard } from "./session-guard";

// Every function below verifies the session on the server (401 without one) and runs as the
// signed-in user. Writes go through Postgres functions, which are the authorization boundary;
// reads rely on row-level security. Nothing here uses the service role key.

const id = z.uuid();
const dateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

type ActivityDbRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  previous_value: unknown;
  new_value: unknown;
  actor_id: string | null;
  created_at: string;
};

function toActivity(row: ActivityDbRow): Activity {
  return {
    id: row.id,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    action: row.action,
    previous: row.previous_value == null ? null : JSON.stringify(row.previous_value),
    next: row.new_value == null ? null : JSON.stringify(row.new_value),
    actor_id: row.actor_id,
    created_at: row.created_at,
  };
}

/** Counts non-deleted tasks per milestone or workstream. */
async function progressBy(db: Db, column: "milestone_id" | "workstream_id"): Promise<Map<string, Progress>> {
  const { data, error } = await db.from("tasks").select("milestone_id, workstream_id, status").is("deleted_at", null);
  if (error) pgFail(error);
  const out = new Map<string, Progress>();
  for (const row of data ?? []) {
    const key = row[column];
    if (!key) continue;
    const entry = out.get(key) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (row.status === "done") entry.done += 1;
    out.set(key, entry);
  }
  return out;
}

/**
 * Returns the caller's profile and roles. The session is verified on the server
 * (401 without one); roles are read from the database, never from the client.
 */
export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }) => loadAccess(context.supabase));

// ---------------------------------------------------------------- tasks: writes

export const updateTaskStatus = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ taskId: id, status: z.enum(TASK_STATUSES) }).parse(d))
  .handler(async ({ data, context }): Promise<StatusChangeResult> => {
    const { data: result, error } = await context.supabase.rpc("update_task_status", {
      p_task_id: data.taskId,
      p_status: data.status,
    });
    if (error) pgFail(error);
    const r = result as unknown as StatusChangeResult & { notification_ids: unknown };
    await dispatchEmails(context.supabase, r.notification_ids);
    return { changed: r.changed, task: r.task, actor_name: r.actor_name, server_time: r.server_time };
  });

const taskPatch = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  description: z.string().max(10000).optional(),
  priority: z.enum(PRIORITIES).optional(),
  due_date: z.union([dateText, z.literal("")]).optional(),
  milestone_id: z.union([id, z.literal("")]).optional(),
  workstream_id: z.union([id, z.literal("")]).optional(),
});

export const updateTask = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ taskId: id, patch: taskPatch }).parse(d))
  .handler(async ({ data, context }): Promise<Task> => {
    const { data: result, error } = await context.supabase.rpc("update_task", { p_task_id: data.taskId, p: data.patch });
    if (error) pgFail(error);
    return (result as unknown as { task: Task }).task;
  });

export const createTask = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) =>
    taskPatch
      .extend({ title: z.string().trim().min(1).max(300), owner_id: z.union([id, z.literal("")]).optional() })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<Task> => {
    const { data: result, error } = await context.supabase.rpc("create_task", { p: data });
    if (error) pgFail(error);
    const r = result as unknown as { task: Task; notification_ids: unknown };
    await dispatchEmails(context.supabase, r.notification_ids);
    return r.task;
  });

export const assignTask = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ taskId: id, ownerId: id.nullable() }).parse(d))
  .handler(async ({ data, context }): Promise<Task> => {
    const { data: result, error } = await context.supabase.rpc("assign_task", {
      p_task_id: data.taskId,
      // The Postgres function accepts NULL to clear the owner; the generated type omits that.
      p_owner_id: data.ownerId as string,
    });
    if (error) pgFail(error);
    const r = result as unknown as { task: Task; notification_ids: unknown };
    await dispatchEmails(context.supabase, r.notification_ids);
    return r.task;
  });

export const softDeleteTask = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ taskId: id }).parse(d))
  .handler(async ({ data, context }): Promise<{ deleted: boolean }> => {
    const { error } = await context.supabase.rpc("soft_delete_task", { p_task_id: data.taskId });
    if (error) pgFail(error);
    return { deleted: true };
  });

// ---------------------------------------------------------------- comments and attachments

export const addComment = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ taskId: id, body: z.string().trim().min(1).max(5000) }).parse(d))
  .handler(async ({ data, context }): Promise<TaskComment> => {
    const { data: result, error } = await context.supabase.rpc("add_comment", { p_task_id: data.taskId, p_body: data.body });
    if (error) pgFail(error);
    const r = result as unknown as { comment: TaskComment; notification_ids: unknown };
    await dispatchEmails(context.supabase, r.notification_ids);
    return r.comment;
  });

export const deleteComment = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ commentId: id }).parse(d))
  .handler(async ({ data, context }): Promise<{ deleted: boolean }> => {
    const { error } = await context.supabase.rpc("delete_comment", { p_comment_id: data.commentId });
    if (error) pgFail(error);
    return { deleted: true };
  });

export const addAttachment = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        taskId: id,
        filePath: z.string().min(1).max(500),
        fileName: z.string().min(1).max(255),
        fileSize: z.number().int().min(0).max(26_214_400),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<TaskAttachment> => {
    const { data: result, error } = await context.supabase.rpc("add_attachment", {
      p_task_id: data.taskId,
      p_file_path: data.filePath,
      p_file_name: data.fileName,
      p_file_size: data.fileSize,
    });
    if (error) pgFail(error);
    return (result as unknown as { attachment: TaskAttachment }).attachment;
  });

/** Removes an attachment record and its file. Row-level security allows only the uploader or an admin. */
export const deleteAttachment = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ attachmentId: id }).parse(d))
  .handler(async ({ data, context }): Promise<{ deleted: boolean }> => {
    const { data: rows, error } = await context.supabase
      .from("task_attachments")
      .delete()
      .eq("id", data.attachmentId)
      .select("file_path");
    if (error) pgFail(error);
    const row = rows?.[0];
    if (!row) fail(403, "FORBIDDEN", "Only the uploader or an admin can delete this attachment");
    const { error: fileError } = await context.supabase.storage.from("task-attachments").remove([row.file_path]);
    if (fileError) console.error("[attachments] file removal failed", fileError.message);
    return { deleted: true };
  });

// ---------------------------------------------------------------- stage gates and attention items

export const decideStageGate = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ gateId: id, status: z.enum(["pending", "approved", "rejected"]) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase.rpc("decide_stage_gate", { p_gate_id: data.gateId, p_status: data.status });
    if (error) pgFail(error);
    return { ok: true };
  });

export const resolveAttentionItem = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: id, status: z.enum(["open", "resolved"]) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase.rpc("resolve_attention_item", { p_item_id: data.itemId, p_status: data.status });
    if (error) pgFail(error);
    return { ok: true };
  });

// ---------------------------------------------------------------- admin

export const adminSetRole = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: id, role: z.enum(ROLES), grant: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase.rpc("admin_set_role", {
      p_user_id: data.userId,
      p_role: data.role,
      p_grant: data.grant,
    });
    if (error) pgFail(error);
    return { ok: true };
  });

export const adminNotificationsLog = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ limit: z.number().int().min(1).max(1000).default(100) }).parse(d ?? {}))
  .handler(async ({ data, context }): Promise<NotificationLogRow[]> => {
    const { data: rows, error } = await context.supabase.rpc("admin_notifications_log", { p_limit: data.limit });
    if (error) pgFail(error);
    return (rows ?? []) as NotificationLogRow[];
  });

export const dataIntegrity = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<IntegrityRow[]> => {
    const { data, error } = await context.supabase.rpc("data_integrity");
    if (error) pgFail(error);
    return (data ?? []) as unknown as IntegrityRow[];
  });

export const runBaselineImport = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<ImportResult> => {
    const { data, error } = await context.supabase.rpc("run_baseline_import");
    if (error) pgFail(error);
    return data as unknown as ImportResult;
  });

/** Admin-only manual trigger. The scheduled run happens inside the database and does not pass through here. */
export const runDailyReminders = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<ReminderResult> => {
    const { data, error } = await context.supabase.rpc("admin_run_daily_reminders");
    if (error) pgFail(error);
    return data as unknown as ReminderResult;
  });

export const listUsers = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserRow[]> => {
    await requireRoles(context.supabase, ["admin"]);
    const [profiles, roles] = await Promise.all([
      context.supabase.from("profiles").select("id, email, display_name, created_at").order("created_at"),
      context.supabase.from("user_roles").select("user_id, role"),
    ]);
    if (profiles.error) pgFail(profiles.error);
    if (roles.error) pgFail(roles.error);
    return (profiles.data ?? []).map((p) => ({
      ...p,
      roles: (roles.data ?? []).filter((r) => r.user_id === p.id).map((r) => r.role),
    }));
  });

export const listAuditLog = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        entityType: z.string().max(60).optional(),
        action: z.string().max(60).optional(),
        actorId: id.optional(),
        limit: z.number().int().min(1).max(5000).default(1000),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }): Promise<Activity[]> => {
    let q = context.supabase.from("activity_log").select("*").order("created_at", { ascending: false }).limit(data.limit);
    if (data.entityType) q = q.eq("entity_type", data.entityType);
    if (data.action) q = q.eq("action", data.action);
    if (data.actorId) q = q.eq("actor_id", data.actorId);
    const { data: rows, error } = await q;
    if (error) pgFail(error);
    return (rows ?? []).map(toActivity);
  });

// ---------------------------------------------------------------- shared reads

export const directory = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<DirectoryEntry[]> => {
    const { data, error } = await context.supabase.rpc("directory");
    if (error) pgFail(error);
    return data ?? [];
  });

export const listTasks = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        status: z.enum(TASK_STATUSES).optional(),
        priority: z.enum(PRIORITIES).optional(),
        ownerId: id.optional(),
        milestoneId: id.optional(),
        workstreamId: id.optional(),
        dueFrom: dateText.optional(),
        dueTo: dateText.optional(),
        search: z.string().max(100).optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }): Promise<Task[]> => {
    let q = context.supabase.from("tasks").select("*").is("deleted_at", null);
    if (data.status) q = q.eq("status", data.status);
    if (data.priority) q = q.eq("priority", data.priority);
    if (data.ownerId) q = q.eq("owner_id", data.ownerId);
    if (data.milestoneId) q = q.eq("milestone_id", data.milestoneId);
    if (data.workstreamId) q = q.eq("workstream_id", data.workstreamId);
    if (data.dueFrom) q = q.gte("due_date", data.dueFrom);
    if (data.dueTo) q = q.lte("due_date", data.dueTo);
    // Strip characters that have a meaning in the filter syntax before building the pattern.
    const term = data.search?.replace(/[%_,()*\\]/g, " ").trim();
    if (term) q = q.or(`title.ilike.%${term}%,code.ilike.%${term}%`);
    const { data: rows, error } = await q.order("due_date", { ascending: true, nullsFirst: false }).order("code");
    if (error) pgFail(error);
    return rows ?? [];
  });

export const getTask = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ taskId: id }).parse(d))
  .handler(async ({ data, context }): Promise<TaskDetail> => {
    const db = context.supabase;
    const [task, comments, attachments] = await Promise.all([
      db.from("tasks").select("*").eq("id", data.taskId).is("deleted_at", null).maybeSingle(),
      db.from("task_comments").select("*").eq("task_id", data.taskId).order("created_at"),
      db.from("task_attachments").select("*").eq("task_id", data.taskId).order("created_at"),
    ]);
    if (task.error) pgFail(task.error);
    if (comments.error) pgFail(comments.error);
    if (attachments.error) pgFail(attachments.error);
    if (!task.data) fail(404, "NOT_FOUND", "Task not found");
    return { task: task.data, comments: comments.data ?? [], attachments: attachments.data ?? [] };
  });

export const listMilestones = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<MilestoneWithProgress[]> => {
    const [{ data, error }, progress] = await Promise.all([
      context.supabase.from("milestones").select("*").order("sort_order"),
      progressBy(context.supabase, "milestone_id"),
    ]);
    if (error) pgFail(error);
    return (data ?? []).map((m) => ({ ...m, ...(progress.get(m.id) ?? { total: 0, done: 0 }) }));
  });

export const listWorkstreams = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<WorkstreamWithProgress[]> => {
    const [{ data, error }, progress] = await Promise.all([
      context.supabase.from("workstreams").select("*").order("sort_order"),
      progressBy(context.supabase, "workstream_id"),
    ]);
    if (error) pgFail(error);
    return (data ?? []).map((w) => ({ ...w, ...(progress.get(w.id) ?? { total: 0, done: 0 }) }));
  });

export const listStageGates = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("stage_gates").select("*").order("sort_order");
    if (error) pgFail(error);
    return data ?? [];
  });

export const listAttentionItems = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("attention_items").select("*").order("sort_order");
    if (error) pgFail(error);
    return data ?? [];
  });

/** Activity is readable by admins and managers only; other roles get an empty list from row-level security. */
export const listActivityForEntity = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ entityType: z.string().min(1).max(60), entityId: id, limit: z.number().int().min(1).max(200).default(50) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<Activity[]> => {
    const { data: rows, error } = await context.supabase
      .from("activity_log")
      .select("*")
      .eq("entity_type", data.entityType)
      .eq("entity_id", data.entityId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) pgFail(error);
    return (rows ?? []).map(toActivity);
  });

// ---------------------------------------------------------------- notifications

export const listNotifications = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("notifications")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) pgFail(error);
    return data ?? [];
  });

export const unreadNotificationCount = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<number> => {
    const { count, error } = await context.supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (error) pgFail(error);
    return count ?? 0;
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ notificationId: id }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.notificationId)
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (error) pgFail(error);
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", context.userId)
      .is("read_at", null);
    if (error) pgFail(error);
    return { ok: true };
  });

/** Internal: the email content for one notification. Postgres allows only the actor or an admin. */
export const notificationEmailPayload = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ notificationId: id }).parse(d))
  .handler(async ({ data, context }): Promise<{ id: string; type: string; title: string; emailed_at: string | null }> => {
    const { data: payload, error } = await context.supabase.rpc("notification_email_payload", {
      p_notification_id: data.notificationId,
    });
    if (error) pgFail(error);
    const p = payload as unknown as { id: string; type: string; title: string; emailed_at: string | null };
    // The recipient address stays on the server.
    return { id: p.id, type: p.type, title: p.title, emailed_at: p.emailed_at };
  });

export const markNotificationEmailed = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) => z.object({ notificationId: id }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { error } = await context.supabase.rpc("mark_notification_emailed", { p_notification_id: data.notificationId });
    if (error) pgFail(error);
    return { ok: true };
  });

// ---------------------------------------------------------------- profile

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<Profile> => {
    const { data, error } = await context.supabase
      .from("profiles")
      .select("id, email, display_name, notification_prefs")
      .eq("id", context.userId)
      .maybeSingle();
    if (error) pgFail(error);
    if (!data) fail(404, "NOT_FOUND", "Profile not found");
    return { ...data, notification_prefs: (data.notification_prefs ?? {}) as Record<string, boolean> };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        display_name: z.string().trim().min(1).max(80).optional(),
        notification_prefs: z.partialRecord(z.enum(NOTIFICATION_TYPES), z.boolean()).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const patch: { display_name?: string; notification_prefs?: Record<string, boolean> } = {};
    if (data.display_name !== undefined) patch.display_name = data.display_name;
    if (data.notification_prefs !== undefined) {
      const current = await context.supabase.from("profiles").select("notification_prefs").eq("id", context.userId).maybeSingle();
      if (current.error) pgFail(current.error);
      patch.notification_prefs = {
        ...((current.data?.notification_prefs ?? {}) as Record<string, boolean>),
        ...(data.notification_prefs as Record<string, boolean>),
      };
    }
    if (Object.keys(patch).length === 0) return { ok: true };
    const { error } = await context.supabase.from("profiles").update(patch).eq("id", context.userId);
    if (error) pgFail(error);
    return { ok: true };
  });
