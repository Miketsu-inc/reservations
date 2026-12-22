import { ACTIONS, createPermissionChecker } from "@reservations/jabulani/lib";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/dashboard")({
  beforeLoad: ({ context: { authContext } }) => {
    const can = createPermissionChecker(
      authContext?.permissions,
      authContext?.employeeId
    );

    if (!can.do(ACTIONS.VIEW_DASHBOARD)) {
      throw redirect({ to: "/calendar", replace: true });
    }
  },
  component: DashboardLayout,
});

function DashboardLayout() {
  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto
        max-lg:pb-(--bottom-nav-space)"
    >
      <Outlet />
    </div>
  );
}
