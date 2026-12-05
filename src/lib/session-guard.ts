import { createMiddleware } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Runs before the generated session check and turns its failures into proper HTTP statuses:
 * 401 when there is no valid session, 500 (fail closed, logged) when the server is misconfigured.
 */
export const statusGuard = createMiddleware({ type: "function" }).server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Unauthorized")) {
      setResponseStatus(401);
      throw new Error("[UNAUTHENTICATED] Sign in required");
    }
    if (message.startsWith("Missing Supabase environment")) {
      console.error("[config] refusing request: backend environment variables are missing");
      setResponseStatus(500);
      throw new Error("[CONFIG] Server is not configured");
    }
    throw error;
  }
});

export { requireSupabaseAuth };
