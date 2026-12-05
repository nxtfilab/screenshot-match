import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, isRedirect, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  ChartColumn,
  CircleAlert,
  Flag,
  Gauge,
  Layers,
  ListChecks,
  Settings,
  ShieldCheck,
  SquareCheckBig,
  UserRound,
} from "lucide-react";
import type { ComponentType } from "react";

import { Wordmark } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import { unreadQuery } from "@/lib/ops-queries";
import { classifyError } from "@/lib/ops-types";
import { getMyAccess } from "@/lib/ops.functions";

// Guard for every signed-in page. Two checks, in order:
// 1. the browser's session is re-validated with the auth server (getUser, not a stored flag);
// 2. the app server verifies the bearer token and loads the roles from the database (401 without a session).
// The session lives in browser storage, so this layout cannot render on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const toLogin = () => redirect({ to: "/login", search: { redirect: location.href } });
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw toLogin();
    try {
      const access = await context.queryClient.fetchQuery({
        queryKey: ["access", data.user.id],
        queryFn: () => getMyAccess(),
        staleTime: 30_000,
      });
      return { access };
    } catch (error) {
      if (isRedirect(error)) throw error;
      if (classifyError(error).kind === "unauthenticated") {
        await supabase.auth.signOut();
        throw toLogin();
      }
      throw error;
    }
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: AuthenticatedLayout,
});

type Icon = ComponentType<{ className?: string }>;

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: Gauge },
  { to: "/tasks", label: "Tasks", icon: SquareCheckBig },
  { to: "/milestones", label: "Milestones", icon: Flag },
  { to: "/workstreams", label: "Workstreams", icon: Layers },
  { to: "/stage-gates", label: "Stage Gates", icon: ListChecks },
  { to: "/attention-items", label: "Attention", icon: CircleAlert },
  { to: "/reports", label: "Reports", icon: ChartColumn },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings },
] as const satisfies readonly { to: string; label: string; icon: Icon }[];

const ADMIN_NAV = [
  { to: "/admin/data-integrity", label: "Data integrity" },
  { to: "/admin/users", label: "Users & roles" },
  { to: "/admin/audit-log", label: "Audit log" },
  { to: "/admin/notifications-log", label: "Notifications log" },
] as const;

function AppSidebar({ isAdmin, unread }: { isAdmin: boolean; unread: number }) {
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);
  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="px-4 py-4">
        <Link to="/dashboard" onClick={close}>
          <Wordmark className="text-lg text-sidebar-foreground" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Programme</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild>
                    <Link
                      to={item.to}
                      onClick={close}
                      activeProps={{ "data-active": "true", "aria-current": "page" }}
                    >
                      <item.icon className="size-4" />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                  {item.to === "/notifications" && unread > 0 ? (
                    <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground">{unread}</SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {isAdmin ? (
          <SidebarGroup>
            <SidebarGroupLabel>Admin</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {ADMIN_NAV.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild>
                      <Link
                        to={item.to}
                        onClick={close}
                        activeProps={{ "data-active": "true", "aria-current": "page" }}
                      >
                        <ShieldCheck className="size-4" />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>
    </Sidebar>
  );
}

function AuthenticatedLayout() {
  const { access } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Polled so a new notification reaches the bell within 30 seconds without a reload.
  const { data: unread = 0 } = useQuery({ ...unreadQuery(), refetchInterval: 20_000, enabled: access.roles.length > 0 });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/login", replace: true });
  }

  return (
    <SidebarProvider>
      <AppSidebar isAdmin={access.roles.includes("admin")} unread={unread} />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b bg-card px-3 py-2 sm:px-4">
          <SidebarTrigger aria-label="Open navigation" className="size-9" />
          <Link to="/dashboard" className="min-w-0 md:invisible">
            <Wordmark className="text-base" />
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            <Button asChild variant="ghost" size="icon" className="relative size-9">
              <Link to="/notifications" aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}>
                <Bell className="size-4" />
                {unread > 0 ? (
                  <span
                    data-testid="bell-badge"
                    className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-semibold leading-4 text-brand-foreground"
                  >
                    {unread > 99 ? "99+" : unread}
                  </span>
                ) : null}
              </Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-9" aria-label="Account menu">
                  <UserRound className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="min-w-0">
                  <span className="block truncate text-sm">{access.display_name}</span>
                  <span className="block truncate text-xs font-normal text-muted-foreground">{access.email}</span>
                  <span className="mt-1 block font-mono text-[11px] font-normal uppercase tracking-wider text-muted-foreground">
                    {access.roles.length > 0 ? access.roles.join(", ") : "no role assigned"}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/settings">Settings</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void signOut()}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <Outlet />
      </SidebarInset>
    </SidebarProvider>
  );
}
