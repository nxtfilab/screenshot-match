import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";

import { Notice, Page, PageError, pageHead, PageHeader, Panel } from "@/components/ops";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { ActionNotice } from "@/hooks/use-status-change";
import { supabase } from "@/integrations/supabase/client";
import { describeError } from "@/lib/format";
import type { Profile } from "@/lib/ops-models";
import { profileQuery } from "@/lib/ops-queries";
import { NOTIFICATION_TYPES, type NotificationType } from "@/lib/ops-types";
import { updateMyProfile } from "@/lib/ops.functions";
import { validateNewPassword } from "@/lib/password-rules";
import { ProgrammeConfiguration } from "@/components/programme-configuration";
import { programmeSettingsQuery } from "@/lib/programme-settings-queries";

const layout = getRouteApi("/_authenticated");

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => pageHead("Settings", "Your profile, password and notification preferences."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery()),
      ...(context.access.roles.includes("admin")
        ? [context.queryClient.ensureQueryData(programmeSettingsQuery())] : []),
    ]);
  },
  errorComponent: PageError,
  component: SettingsPage,
});

const PREFS: Record<NotificationType, { label: string; hint: string }> = {
  assignment: { label: "Assignment", hint: "A task is assigned to you." },
  status_change: { label: "Status change", hint: "The status of one of your tasks changes." },
  comment: { label: "Comment", hint: "Someone comments on one of your tasks." },
  due_soon: { label: "Due soon", hint: "One of your tasks is due shortly." },
  overdue: { label: "Overdue", hint: "One of your tasks has passed its due date." },
  digest: { label: "Daily digest", hint: "A daily summary of your open tasks." },
};

/** A type with no saved choice is on, except the digest, which is opt-in. */
function prefOn(prefs: Record<string, boolean>, type: NotificationType): boolean {
  return prefs[type] ?? type !== "digest";
}

function SettingsPage() {
  const { data: profile } = useSuspenseQuery(profileQuery());
  const { access } = layout.useRouteContext();
  return (
    <Page className="max-w-3xl">
      <PageHeader eyebrow="Settings" title="Settings" />
      <div className="grid gap-4">
        {access.roles.includes("admin") ? <ProgrammeConfiguration /> : null}
        <ProfileSection profile={profile} />
        <PasswordSection />
        <PreferencesSection profile={profile} />
      </div>
    </Page>
  );
}

function ProfileSection({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const router = useRouter();
  const save = useServerFn(updateMyProfile);
  const [name, setName] = useState(profile.display_name);
  const [notice, setNotice] = useState<ActionNotice>(null);
  const mutation = useMutation({
    mutationFn: (display_name: string) => save({ data: { display_name } }),
    onSuccess: async () => {
      setNotice({ kind: "ok", text: "Profile saved." });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["profile"] }),
        qc.invalidateQueries({ queryKey: ["access"] }),
        qc.invalidateQueries({ queryKey: ["directory"] }),
      ]);
      // Re-runs the signed-in layout so the name in the account menu updates.
      await router.invalidate();
    },
    onError: (e) => setNotice({ kind: "error", text: describeError(e) }),
  });
  const trimmed = name.trim();

  function submit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (trimmed.length === 0 || trimmed.length > 80) {
      setNotice({ kind: "error", text: "Enter a display name of 1 to 80 characters." });
      return;
    }
    mutation.mutate(trimmed);
  }

  return (
    <Panel title="Profile">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <div className="grid gap-1.5">
          <Label htmlFor="display-name">Display name</Label>
          <Input id="display-name" value={name} maxLength={80} autoComplete="name" onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" value={profile.email} readOnly aria-readonly className="bg-muted text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Your email is your sign-in and cannot be changed here.</p>
        </div>
        {notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : null}
        <div>
          <Button type="submit" disabled={mutation.isPending || trimmed === profile.display_name}>
            {mutation.isPending ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function PasswordSection() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [notice, setNotice] = useState<ActionNotice>(null);
  const mutation = useMutation({
    mutationFn: async (next: string) => {
      const { error } = await supabase.auth.updateUser({ password: next });
      if (error) throw error;
    },
    onSuccess: () => {
      setPassword("");
      setConfirm("");
      setNotice({ kind: "ok", text: "Password changed. Use the new password the next time you sign in." });
    },
    onError: (e) => setNotice({ kind: "error", text: e instanceof Error && e.message ? `Password not changed — ${e.message}` : "Password not changed. Please try again." }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setNotice(null);
    const found = validateNewPassword(password, confirm);
    setErrors(found);
    if (found.password || found.confirm) return;
    mutation.mutate(password);
  }

  return (
    <Panel title="Password">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <div className="grid gap-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            value={password}
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="new-password-help"
            onChange={(e) => setPassword(e.target.value)}
          />
          <p id="new-password-help" className={errors.password ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {errors.password ?? "At least 10 characters, with a letter and a number."}
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirm}
            aria-invalid={errors.confirm ? true : undefined}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {errors.confirm ? <p className="text-xs text-destructive">{errors.confirm}</p> : null}
        </div>
        {notice ? <Notice kind={notice.kind}>{notice.text}</Notice> : null}
        <div>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Change password"}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

function PreferencesSection({ profile }: { profile: Profile }) {
  const qc = useQueryClient();
  const save = useServerFn(updateMyProfile);
  const [notice, setNotice] = useState<ActionNotice>(null);
  const key = profileQuery().queryKey;
  const mutation = useMutation({
    mutationFn: (v: { type: NotificationType; on: boolean }) => save({ data: { notification_prefs: { [v.type]: v.on } } }),
    onMutate: async (v) => {
      setNotice(null);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Profile>(key);
      if (previous) qc.setQueryData<Profile>(key, { ...previous, notification_prefs: { ...previous.notification_prefs, [v.type]: v.on } });
      return { previous };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.previous) qc.setQueryData(key, ctx.previous);
      setNotice({ kind: "error", text: describeError(e) });
    },
    onSuccess: (_r, v) => setNotice({ kind: "ok", text: `${PREFS[v.type].label} notifications turned ${v.on ? "on" : "off"}.` }),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });

  return (
    <Panel title="Preferences">
      <p className="mb-3 text-sm text-muted-foreground">Choose which notifications you receive. Each change is saved straight away.</p>
      <ul className="divide-y">
        {NOTIFICATION_TYPES.map((type) => (
          <li key={type} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
            <div className="min-w-0">
              <Label htmlFor={`pref-${type}`}>{PREFS[type].label}</Label>
              <p className="text-xs text-muted-foreground">{PREFS[type].hint}</p>
            </div>
            <Switch
              id={`pref-${type}`}
              checked={prefOn(profile.notification_prefs, type)}
              onCheckedChange={(on) => mutation.mutate({ type, on })}
            />
          </li>
        ))}
      </ul>
      {notice ? (
        <div className="mt-3">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
    </Panel>
  );
}
