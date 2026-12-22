import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/customers")({
  component: CustomersLayout,
});

function CustomersLayout() {
  return (
    <div
      className="flex h-full min-h-0 flex-col overflow-y-auto px-4 pt-4
        max-lg:pb-(--bottom-nav-space)"
    >
      <Outlet />
    </div>
  );
}
