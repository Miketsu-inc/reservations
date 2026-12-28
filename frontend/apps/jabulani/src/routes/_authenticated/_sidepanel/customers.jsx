import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/customers")({
  component: CustomersLayout,
});

function CustomersLayout() {
  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pt-4">
      <Outlet />
    </div>
  );
}
