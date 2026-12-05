import type { ReactNode } from "react";

import { PROGRAMME } from "@/lib/ops-types";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1.5 font-semibold tracking-tight ${className}`}>
      <span className="inline-block size-2.5 translate-y-[-1px] rounded-[2px] bg-brand" aria-hidden />
      NxtFi <span className="font-mono text-[0.8em] font-medium uppercase tracking-widest opacity-70">Ops</span>
    </span>
  );
}

/** Shared frame for the sign-in, sign-up and password pages. */
export function AuthShell({ title, lead, children, footer }: { title: string; lead: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="hidden flex-col justify-between bg-ink p-10 text-ink-foreground lg:flex">
        <Wordmark className="text-xl" />
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-brand">Programme workspace</p>
          <p className="mt-3 max-w-sm text-3xl font-semibold leading-tight">{PROGRAMME.name}</p>
          <p className="mt-4 font-mono text-sm opacity-70">23 Nov 2026 – 23 Feb 2027</p>
        </div>
        <p className="max-w-sm text-sm opacity-60">
          Evidence before execution. Access is limited to named accounts; every change is recorded.
        </p>
      </aside>
      <main className="flex min-w-0 flex-col px-5 pb-10 pt-6 sm:px-10 lg:justify-center lg:py-10">
        <div className="mx-auto w-full max-w-sm">
          <Wordmark className="text-lg lg:hidden" />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight lg:mt-0">{title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{lead}</p>
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6 text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}

export function FormError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
      {children}
    </p>
  );
}
