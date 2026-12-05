import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import { EmptyState, Page, PageError, pageHead, PageHeader, Panel, StatusPill } from "@/components/ops";
import { Progress } from "@/components/ui/progress";
import { fmtDate, fmtDateTime, humanize } from "@/lib/format";
import { attentionQuery, auditQuery, directoryQuery, milestonesQuery, stageGatesQuery, tasksQuery } from "@/lib/ops-queries";
import { PROGRAMME, STATUS_LABEL, TASK_STATUSES } from "@/lib/ops-types";
import { completionPct, programmeEndDate, todayInDubai, workingDaysRemaining } from "@/lib/programme";
import { programmeSettingsQuery } from "@/lib/programme-settings-queries";

const layout = getRouteApi("/_authenticated");

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("Executive Overview", "Programme status for the NxtFi 90-day business build."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(tasksQuery()),
      context.queryClient.ensureQueryData(milestonesQuery()),
      context.queryClient.ensureQueryData(attentionQuery()),
      context.queryClient.ensureQueryData(stageGatesQuery()),
      context.queryClient.ensureQueryData(directoryQuery()),
      context.queryClient.ensureQueryData(programmeSettingsQuery()),
    ]);
  },
  errorComponent: PageError,
  component: DashboardPage,
});

const IMPORT_HINT = (
  <>
    The baseline import has not been run. Go to{" "}
    <Link to="/admin/data-integrity" className="underline underline-offset-4">
      /admin/data-integrity
    </Link>
    .
  </>
);

function DashboardPage() {
  const { access } = layout.useRouteContext();
  const { data: tasks } = useSuspenseQuery(tasksQuery());
  const { data: milestones } = useSuspenseQuery(milestonesQuery());
  const { data: attention } = useSuspenseQuery(attentionQuery());
  const { data: gates } = useSuspenseQuery(stageGatesQuery());
  const { data: people } = useSuspenseQuery(directoryQuery());
  const { data: programmeSettings } = useSuspenseQuery(programmeSettingsQuery());
  const canSeeActivity = access.roles.includes("admin") || access.roles.includes("manager");
  const activity = useQuery({ ...auditQuery({ limit: 10 }), enabled: canSeeActivity });

  const today = todayInDubai();
  const endDate = programmeEndDate(programmeSettings.start_date);
  const remaining = workingDaysRemaining(today, endDate);
  const completion = completionPct(tasks);
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const currentGate = gates.find((g) => g.status !== "approved");
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.display_name ?? (id ? "Unknown user" : "System");

  if (access.roles.length === 0) {
    return (
      <Page>
        <PageHeader eyebrow="Executive Overview" title="Your account is confirmed" />
        <EmptyState title="No role assigned yet">
          Programme records stay hidden until an administrator assigns this account a role. No role is granted at sign-up.
        </EmptyState>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow="Executive Overview"
        title={PROGRAMME.name}
        lead={`Programme Start: ${fmtDate(programmeSettings.start_date)} · As of ${fmtDate(today)} · Programme End: ${fmtDate(endDate)}`}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Working days remaining">
          <p className="font-mono text-4xl font-medium tabular-nums" data-testid="working-days">
            {remaining}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Monday–Friday, up to and including {fmtDate(endDate)}</p>
        </Panel>

        <Panel title="Overall completion" className="lg:col-span-2">
          {completion === null ? (
            <EmptyState title="No tasks yet">{IMPORT_HINT}</EmptyState>
          ) : (
            <>
              <div className="flex items-baseline gap-3">
                <p className="font-mono text-4xl font-medium tabular-nums" data-testid="completion">
                  {completion}%
                </p>
                <p className="text-sm text-muted-foreground">
                  {doneCount} of {tasks.length} tasks done
                </p>
              </div>
              <Progress value={completion} className="mt-3" aria-label="Overall completion" />
            </>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Milestones by status" action={<Link to="/milestones" className="text-sm underline underline-offset-4">All milestones</Link>}>
          {milestones.length === 0 ? (
            <EmptyState title="No milestones yet">{IMPORT_HINT}</EmptyState>
          ) : (
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-4">
              {TASK_STATUSES.map((s) => (
                <div key={s} className="bg-card px-3 py-3">
                  <dt className="text-xs text-muted-foreground">{STATUS_LABEL[s]}</dt>
                  <dd className="mt-1 font-mono text-2xl font-medium tabular-nums">{milestones.filter((m) => m.status === s).length}</dd>
                </div>
              ))}
            </dl>
          )}
        </Panel>

        <Panel title="Current stage gate" action={<Link to="/stage-gates" className="text-sm underline underline-offset-4">All gates</Link>}>
          {gates.length === 0 ? (
            <EmptyState title="No stage gates yet">{IMPORT_HINT}</EmptyState>
          ) : !currentGate ? (
            <EmptyState title="Every stage gate is approved" />
          ) : (
            <div className="min-w-0">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <p className="font-medium">
                  <span className="mr-2 font-mono text-xs text-muted-foreground">{currentGate.code}</span>
                  {currentGate.title}
                </p>
                <StatusPill status={currentGate.status} />
              </div>
              <p className="mt-3 text-xs font-medium text-muted-foreground">Evidence required</p>
              <p className="mt-1 text-sm">{currentGate.evidence_required ?? "—"}</p>
              <p className="mt-3 text-xs text-muted-foreground">Target {fmtDate(currentGate.target_date)}</p>
            </div>
          )}
        </Panel>
      </div>

      <Panel
        title="Attention items"
        className="mt-4"
        action={<Link to="/attention-items" className="text-sm underline underline-offset-4">Full register</Link>}
      >
        {attention.length === 0 ? (
          <EmptyState title="No attention items yet">{IMPORT_HINT}</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2 pr-3 font-medium">Condition</th>
                  <th className="pb-2 pr-3 font-medium">Owner</th>
                  <th className="pb-2 pr-3 font-medium">Due date</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {attention.slice(0, 5).map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3">
                      <Link to="/attention-items" className="font-medium underline-offset-4 hover:underline">
                        {a.condition}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">{a.owner_label ?? (a.owner_id ? nameOf(a.owner_id) : "Unassigned")}</td>
                    <td className="py-2 pr-3 text-muted-foreground">{fmtDate(a.due_date)}</td>
                    <td className="py-2">
                      <StatusPill status={a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {canSeeActivity ? (
        <Panel title="Recent activity" className="mt-4">
          {activity.isPending ? (
            <p className="text-sm text-muted-foreground">Loading activity…</p>
          ) : activity.isError ? (
            <p className="text-sm text-destructive">Activity could not be loaded.</p>
          ) : activity.data.length === 0 ? (
            <EmptyState title="No activity recorded yet" />
          ) : (
            <ul className="divide-y text-sm">
              {activity.data.map((a) => (
                <li key={a.id} className="grid gap-x-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <span className="min-w-0">
                    <span className="font-medium">{nameOf(a.actor_id)}</span> — {humanize(a.action)} — {humanize(a.entity_type)}
                  </span>
                  <span className="text-muted-foreground">{fmtDateTime(a.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}
    </Page>
  );
}
