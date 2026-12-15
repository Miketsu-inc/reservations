import { DashboardSquare01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { TopNavBar, TopNavBarItem } from "@reservations/jabulani/components";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/dashboard/_topnav"
)({
  beforeLoad: ({ context: { authContext } }) => {
    // staff land on the calendar instead of a dashboard
    if (authContext?.role === "staff") {
      throw redirect({ to: "/calendar", replace: true });
    }
  },
  component: DashboardLayout,
});

function DashboardLayout() {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden pt-2">
      <TopNavBar>
        <TopNavBarItem from={Route.fullPath} to="/dashboard">
          <Icon icon={DashboardSquare01Icon} styles="size-4.5" />
          <span>Dashboard</span>
        </TopNavBarItem>
      </TopNavBar>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
}
