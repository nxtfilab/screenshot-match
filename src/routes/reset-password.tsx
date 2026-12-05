import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { AuthShell, FormError } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { validateNewPassword } from "@/lib/password-rules";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password · NxtFi Ops" },
      { name: "description", content: "Choose a new password for your NxtFi Ops account." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Choose a new password · NxtFi Ops" },
      { property: "og:description", content: "Choose a new password for your NxtFi Ops account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // "checking" until we know whether the reset link produced a recovery session.
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let settled = false;
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (session && !settled)) {
        settled = true;
        setState("ready");
      }
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (settled) return;
      if (s.session) {
        settled = true;
        setState("ready");
      } else if (!fromLink) {
        settled = true;
        setState("invalid");
      }
    });
    // A link that never yields a session is expired or already used.
    const timer = window.setTimeout(() => {
      if (!settled) setState("invalid");
    }, 6000);
    return () => {
      data.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = validateNewPassword(password, confirm);
    setErrors(next);
    if (next.password || next.confirm) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrors({ form: error.message });
        return;
      }
      await navigate({ to: "/dashboard", replace: true });
    } finally {
      setBusy(false);
    }
  }

  if (state === "invalid") {
    return (
      <AuthShell
        title="This link no longer works"
        lead="Reset links expire and can be used once. Request a new one to continue."
        footer={
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Back to sign in
          </Link>
        }
      >
        <Button asChild className="h-11 w-full text-base">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" lead="You will stay signed in after saving it.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" type="password" autoComplete="new-password" className="h-11 text-base" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby="password-hint" />
          <p id="password-hint" className={`text-sm ${errors.password ? "text-destructive" : "text-muted-foreground"}`}>
            {errors.password ?? "At least 10 characters, with a letter and a number."}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" className="h-11 text-base" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={Boolean(errors.confirm)} aria-describedby={errors.confirm ? "confirm-error" : undefined} />
          {errors.confirm ? <p id="confirm-error" className="text-sm text-destructive">{errors.confirm}</p> : null}
        </div>
        {errors.form ? <FormError>{errors.form}</FormError> : null}
        <Button type="submit" className="h-11 w-full text-base" disabled={busy || state !== "ready"}>
          {state === "checking" ? "Checking link…" : busy ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthShell>
  );
}
