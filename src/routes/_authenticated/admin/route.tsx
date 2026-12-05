import { createFileRoute, getRouteApi, Outlet } from "@tanstack/react-router";

import { Forbidden } from "@/components/ops";

const layout = getRouteApi("/_authenticated");

// Admin area. The role comes from the parent layout, which loaded it from the database on the
// server. Non-admins see a 403 page here; every admin server function also refuses them itself.
export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const { access } = layout.useRouteContext();
  if (!access.roles.includes("admin")) return <Forbidden what="the admin area" />;
  return <Outlet />;
}
