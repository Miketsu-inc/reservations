import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/integrations")(
  {
    component: IntegrationsLayout,
  }
);

function IntegrationsLayout() {
  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-col items-center
        overflow-y-auto px-4 pt-4"
    >
      <div className="w-full max-w-4xl">
        <Outlet />
      </div>
    </div>
  );
}
