import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthShell, FormError } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset password · NxtFi Ops" },
      { name: "description", content: "Request a password reset link for your NxtFi Ops account." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Reset password · NxtFi Ops" },
      { property: "og:description", content: "Request a password reset link for your NxtFi Ops account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError && (resetError.name === "AuthRetryableFetchError" || /fetch/i.test(resetError.message))) {
        setError("Could not reach the server. Check your connection and try again.");
        return;
      }
      // Same message whether or not the address has an account.
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
      Back to sign in
    </Link>
  );

  if (sent) {
    return (
      <AuthShell title="Check your email" lead="If that address has an account, a reset link is on its way. The link opens a page where you choose a new password." footer={back}>
        <p className="rounded-md border bg-card px-3 py-3 text-sm text-muted-foreground">The link expires after a short time. Request a new one if it no longer works.</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Reset password" lead="Enter your account email and we will send a reset link." footer={back}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" inputMode="email" className="h-11 text-base" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {error ? <FormError>{error}</FormError> : null}
        <Button type="submit" className="h-11 w-full text-base" disabled={busy || !email}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
    </AuthShell>
  );
}
