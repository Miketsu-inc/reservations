import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/calendar")({
  component: CalendarLayout,
});

function CalendarLayout() {
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-y-auto">
      <Outlet />
    </div>
  );
}
