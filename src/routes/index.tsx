import { createFileRoute, redirect } from "@tanstack/react-router";
import { pageHead } from "@/components/ops";

// The workspace has no public surface: the root address goes straight to the dashboard,
// whose guard sends signed-out visitors to /login.
export const Route = createFileRoute("/")({
  head: () => pageHead("Operations Hub", "NxtFi programme operations workspace for tasks, milestones and governance."),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
