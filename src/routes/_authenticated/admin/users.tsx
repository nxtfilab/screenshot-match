import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { X } from "lucide-react";
import { useState } from "react";

import { EmptyState, NativeSelect, Notice, Page, pageHead, PageHeader } from "@/components/ops";
import type { ActionNotice } from "@/hooks/use-status-change";
import { describeError, fmtDate, humanize } from "@/lib/format";
import { usersQuery } from "@/lib/ops-queries";
import { ROLES, type Role } from "@/lib/ops-types";
import { adminSetRole } from "@/lib/ops.functions";

const layout = getRouteApi("/_authenticated");

export const Route = createFileRoute("/_authenticated/admin/users")({
  head: () => pageHead("Users & roles", "Accounts in the workspace and the roles they hold."),
  component: UsersPage,
});

function UsersPage() {
  const { access } = layout.useRouteContext();
  const qc = useQueryClient();
  const users = useQuery(usersQuery());
  const setRole = useServerFn(adminSetRole);
  const [notice, setNotice] = useState<ActionNotice>(null);
  const mutation = useMutation({
    mutationFn: (v: { userId: string; name: string; role: Role; grant: boolean }) =>
      setRole({ data: { userId: v.userId, role: v.role, grant: v.grant } }),
    onMutate: () => setNotice(null),
    onSuccess: (_r, v) => {
      setNotice({ kind: "ok", text: `${humanize(v.role)} role ${v.grant ? "granted to" : "revoked from"} ${v.name}.` });
      void qc.invalidateQueries({ queryKey: ["users"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
    onError: (e) => setNotice({ kind: "error", text: describeError(e) }),
  });

  return (
    <Page>
      <PageHeader eyebrow="Admin" title="Users & roles" lead="Grant or revoke roles. Your own roles cannot be changed from your own account." />
      {notice ? (
        <div className="mb-4">
          <Notice kind={notice.kind}>{notice.text}</Notice>
        </div>
      ) : null}
      {users.isPending ? (
        <p className="text-sm text-muted-foreground">Loading users…</p>
      ) : users.isError ? (
        <Notice kind="error">{describeError(users.error)}</Notice>
      ) : users.data.length === 0 ? (
        <EmptyState title="No users yet" />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Joined</th>
                <th className="px-3 py-2 font-medium">Roles</th>
                <th className="px-3 py-2 font-medium">Grant a role</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.data.map((u) => {
                const self = u.id === access.user_id;
                const missing = ROLES.filter((r) => !u.roles.includes(r));
                return (
                  <tr key={u.id}>
                    <td className="px-3 py-2 font-medium">
                      {u.display_name}
                      {self ? <span className="ml-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">you</span> : null}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">{u.email}</td>
                    <td className="px-3 py-2 text-muted-foreground">{fmtDate(u.created_at)}</td>
                    <td className="px-3 py-2">
                      {u.roles.length === 0 ? (
                        <span className="text-muted-foreground">No role</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {u.roles.map((r) => (
                            <span key={r} className="inline-flex items-center gap-1 rounded-full border bg-muted py-0.5 pl-2 pr-1 text-xs font-medium">
                              {humanize(r)}
                              {self ? (
                                <span className="pr-1" />
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Revoke ${r} from ${u.display_name}`}
                                  disabled={mutation.isPending}
                                  onClick={() => mutation.mutate({ userId: u.id, name: u.display_name, role: r as Role, grant: false })}
                                  className="grid size-5 place-items-center rounded-full text-muted-foreground outline-hidden hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                                >
                                  <X className="size-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <NativeSelect
                        aria-label={`Grant a role to ${u.display_name}`}
                        className="h-9 w-40"
                        value=""
                        disabled={self || missing.length === 0 || mutation.isPending}
                        onChange={(e) => {
                          const role = ROLES.find((r) => r === e.target.value);
                          if (role) mutation.mutate({ userId: u.id, name: u.display_name, role, grant: true });
                        }}
                      >
                        <option value="">{self ? "Not available" : missing.length === 0 ? "Has every role" : "Grant role…"}</option>
                        {missing.map((r) => (
                          <option key={r} value={r}>
                            {humanize(r)}
                          </option>
                        ))}
                      </NativeSelect>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
