import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { describeError, humanize } from "@/lib/format";
import { classifyError } from "@/lib/ops-types";
import { cn } from "@/lib/utils";

export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} · NxtFi Ops` },
      { name: "description", content: description },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: `${title} · NxtFi Ops` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("mx-auto w-full min-w-0 max-w-7xl px-4 py-6 sm:px-6 sm:py-8", className)}>{children}</main>;
}

export function PageHeader({ eyebrow, title, lead, actions }: { eyebrow: string; title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div className="min-w-0">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">{title}</h1>
        {lead ? <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{lead}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

const PILL: Record<string, string> = {
  not_started: "border-border bg-muted text-muted-foreground",
  pending: "border-border bg-muted text-muted-foreground",
  in_progress: "border-warning/40 bg-warning/10 text-foreground",
  open: "border-warning/40 bg-warning/10 text-foreground",
  blocked: "border-destructive/40 bg-destructive/10 text-destructive",
  rejected: "border-destructive/40 bg-destructive/10 text-destructive",
  overdue: "border-destructive/40 bg-destructive/10 text-destructive",
  variance: "border-destructive/40 bg-destructive/10 text-destructive",
  done: "border-success/40 bg-success/10 text-success",
  approved: "border-success/40 bg-success/10 text-success",
  resolved: "border-success/40 bg-success/10 text-success",
  pass: "border-success/40 bg-success/10 text-success",
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium",
        PILL[status] ?? "border-border bg-muted text-muted-foreground",
      )}
    >
      {label ?? humanize(status)}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: string }) {
  const hot = priority === "critical" || priority === "high";
  return (
    <span className={cn("font-mono text-[11px] uppercase tracking-wider", hot ? "text-brand" : "text-muted-foreground")}>
      {priority}
    </span>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed bg-card px-4 py-8 text-center">
      <p className="text-sm font-medium">{title}</p>
      {children ? <div className="mt-1 text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

/** Inline result of an action: confirmation or a classified error. Never silent. */
export function Notice({ kind, children }: { kind: "ok" | "error"; children: ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-3 py-2 text-sm",
        kind === "error" ? "border-destructive/30 bg-destructive/5 text-destructive" : "border-success/30 bg-success/5 text-success",
      )}
    >
      {children}
    </p>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-lg border bg-card", className)}>
      {title ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-3">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-10 w-full min-w-0 rounded-md border border-input bg-background px-2.5 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}

/** Proper 403 page for a signed-in user without the required role. */
export function Forbidden({ what }: { what: string }) {
  return (
    <Page>
      <div className="mx-auto max-w-lg rounded-lg border bg-card p-8 text-center">
        <p className="font-mono text-5xl font-medium text-brand">403</p>
        <h1 className="mt-3 text-xl font-semibold tracking-tight">You do not have access to {what}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This area is limited to administrators. Your account is signed in, but its role does not include it. Ask an
          administrator if you need access.
        </p>
        <Button asChild className="mt-6">
          <Link to="/dashboard">Back to the dashboard</Link>
        </Button>
      </div>
    </Page>
  );
}

/** Route-level error view. Shows the classified reason and a retry that re-runs the loader. */
export function PageError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const { kind } = classifyError(error);
  if (kind === "forbidden") return <Forbidden what="this page" />;
  return (
    <Page>
      <div className="mx-auto max-w-lg rounded-lg border bg-card p-8 text-center">
        <h1 className="text-xl font-semibold tracking-tight">
          {kind === "not_found" ? "Not found" : kind === "network" ? "No connection" : "This page did not load"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{describeError(error)}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button
            onClick={() => {
              void router.invalidate();
              reset();
            }}
          >
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link to="/dashboard">Dashboard</Link>
          </Button>
        </div>
      </div>
    </Page>
  );
}

export function PageNotFound() {
  return (
    <Page>
      <EmptyState title="Not found">
        This record does not exist or was removed. <Link to="/tasks" className="underline underline-offset-4">Back to tasks</Link>
      </EmptyState>
    </Page>
  );
}
