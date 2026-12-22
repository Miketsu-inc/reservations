import { ServerError } from "@reservations/components";
import { ACTIONS, createPermissionChecker } from "@reservations/jabulani/lib";
import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/team")({
  beforeLoad: ({ context: { authContext } }) => {
    const can = createPermissionChecker(
      authContext.permissions,
      authContext.employeeId
    );

    if (!can.do(ACTIONS.MANAGE_TEAM)) {
      throw new Error("You don't have access to this page");
    }
  },
  component: TeamLayout,
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function TeamLayout() {
  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-y-auto px-4 pt-4
        max-lg:pb-(--bottom-nav-space)"
    >
      <Outlet />
    </div>
  );
}
