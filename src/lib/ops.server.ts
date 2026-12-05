import { setResponseStatus } from "@tanstack/react-start/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import type { Access, Role } from "./ops-types";

export type Db = SupabaseClient<Database>;

/** Sets the HTTP status and throws a coded error the client can classify. */
export function fail(status: number, code: string, message: string): never {
  setResponseStatus(status);
  throw new Error(`[${code}] ${message}`);
}

/** Maps a database error to an HTTP status. Unknown errors are logged and hidden from the caller. */
export function pgFail(error: { code?: string; message: string }): never {
  switch (error.code) {
    case "42501":
      return fail(403, "FORBIDDEN", error.message);
    case "28000":
      return fail(401, "UNAUTHENTICATED", "Sign in required");
    case "P0002":
      return fail(404, "NOT_FOUND", error.message);
    case "22023":
    case "22P02":
    case "23514":
    case "23503":
      return fail(400, "VALIDATION", error.message);
    default:
      console.error("[ops] database error", error.code, error.message);
      return fail(500, "SERVER", "Something went wrong");
  }
}

/** Loads the verified caller's profile and roles from the database (never from the client). */
export async function loadAccess(db: Db): Promise<Access> {
  const { data, error } = await db.rpc("my_access");
  if (error) pgFail(error);
  if (!data) fail(403, "FORBIDDEN", "403 Forbidden: no profile for this account");
  return data as unknown as Access;
}

export async function requireRoles(db: Db, allowed: readonly Role[], message = "403 Forbidden"): Promise<Access> {
  const access = await loadAccess(db);
  if (!access.roles.some((r) => allowed.includes(r))) fail(403, "FORBIDDEN", message);
  return access;
}

type EmailPayload = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  to: string;
  to_name: string;
  emailed_at: string | null;
};

/**
 * Sends one notification by email. Without RESEND_API_KEY and MAIL_FROM the payload is logged
 * and the notification is still marked as emailed, so the pipeline is testable before a provider exists.
 */
export async function sendNotificationEmailById(db: Db, notificationId: string): Promise<"sent" | "logged" | "skipped"> {
  const { data, error } = await db.rpc("notification_email_payload", { p_notification_id: notificationId });
  if (error) pgFail(error);
  const payload = data as unknown as EmailPayload;
  if (payload.emailed_at) return "skipped";

  const apiKey = process.env["RESEND_API_KEY"];
  const from = process.env["MAIL_FROM"];
  const base = process.env["APP_URL"] ?? "";
  let outcome: "sent" | "logged" = "logged";
  if (apiKey && from) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject: payload.title,
        text: `${payload.body ?? ""}\n\n${payload.link ? base + payload.link : ""}`.trim(),
      }),
    });
    if (!res.ok) {
      console.error("[email] provider rejected notification", notificationId, res.status);
      return "skipped";
    }
    outcome = "sent";
  } else {
    console.log("[email] provider not configured; payload logged", JSON.stringify({ ...payload, to: "<redacted>" }));
  }
  const { error: markError } = await db.rpc("mark_notification_emailed", { p_notification_id: notificationId });
  if (markError) pgFail(markError);
  return outcome;
}

export async function dispatchEmails(db: Db, ids: unknown): Promise<void> {
  if (!Array.isArray(ids)) return;
  for (const id of ids) {
    if (typeof id !== "string") continue;
    try {
      await sendNotificationEmailById(db, id);
    } catch (e) {
      // Email is best-effort: never fail the user's action because a notification email failed.
      console.error("[email] dispatch failed", id, e instanceof Error ? e.message : e);
    }
  }
}
