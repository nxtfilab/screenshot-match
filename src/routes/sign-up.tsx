import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthShell, FormError } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { validateNewPassword } from "@/lib/password-rules";

export const Route = createFileRoute("/sign-up")({
  head: () => ({
    meta: [
      { title: "Create account · NxtFi Ops" },
      { name: "description", content: "Create an account for the NxtFi programme operations workspace." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Create account · NxtFi Ops" },
      { property: "og:description", content: "Create an account for the NxtFi programme operations workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignUpPage,
});

function SignUpPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) next.email = "Enter a valid email address.";
    const pw = validateNewPassword(password, confirm);
    if (pw.password) next.password = pw.password;
    if (pw.confirm) next.confirm = pw.confirm;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) {
        const offline = error.name === "AuthRetryableFetchError" || /fetch/i.test(error.message);
        setErrors({ form: offline ? "Could not reach the server. Check your connection and try again." : error.message });
        return;
      }
      setSentTo(cleanEmail);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        lead={`We sent a confirmation link to ${sentTo}. Open it to confirm the address, then sign in.`}
        footer={
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Back to sign in
          </Link>
        }
      >
        <p className="rounded-md border bg-card px-3 py-3 text-sm text-muted-foreground">
          A new account has no access until an administrator assigns it a role. Nothing is granted automatically.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create account"
      lead="You will confirm your email before you can sign in."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" inputMode="email" className="h-11 text-base" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} />
          {errors.email ? <p id="email-error" className="text-sm text-destructive">{errors.email}</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="new-password" className="h-11 text-base" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby="password-hint" />
          <p id="password-hint" className={`text-sm ${errors.password ? "text-destructive" : "text-muted-foreground"}`}>
            {errors.password ?? "At least 10 characters, with a letter and a number."}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" className="h-11 text-base" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={Boolean(errors.confirm)} aria-describedby={errors.confirm ? "confirm-error" : undefined} />
          {errors.confirm ? <p id="confirm-error" className="text-sm text-destructive">{errors.confirm}</p> : null}
        </div>
        {errors.form ? <FormError>{errors.form}</FormError> : null}
        <Button type="submit" className="h-11 w-full text-base" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
