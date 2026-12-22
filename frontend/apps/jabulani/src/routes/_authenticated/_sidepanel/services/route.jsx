import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/services")({
  component: ServicesLayout,
});

function ServicesLayout() {
  return (
    <div
      className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto
        max-lg:pb-(--bottom-nav-space)"
    >
      <Outlet />
    </div>
  );
}
