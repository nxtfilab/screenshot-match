import { createFileRoute } from "@tanstack/react-router";

import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// HTTP trigger for the daily reminders, for a scheduler outside the database.
// The caller must send "Authorization: Bearer <LOVABLE_CRON_SECRET>"; anything else gets 401.
// The database function is callable only by the server's privileged client, so that client is
// loaded here, and only after the caller has been verified.
export const Route = createFileRoute("/api/cron/daily-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data, error } = await supabaseAdmin.rpc("run_daily_reminders");
          if (error) {
            console.error("[cron] run_daily_reminders failed", error.code, error.message);
            return Response.json({ ok: false, error: "Reminder run failed" }, { status: 500 });
          }
          return Response.json({ ok: true, result: data }, { status: 200, headers: { "Cache-Control": "no-store" } });
        } catch (e) {
          console.error("[cron] daily reminders could not start", e instanceof Error ? e.message : e);
          return Response.json({ ok: false, error: "Server configuration error" }, { status: 500 });
        }
      },
    },
  },
});
