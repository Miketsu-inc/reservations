import { BackLink } from "@reservations/jabulani/components";
import {
  createFileRoute,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { SettingsNav } from "./-components/SettingsMenu";

export const Route = createFileRoute("/_authenticated/_sidepanel/settings")({
  component: SettingsLayout,
});

function SettingsLayout() {
  const isIndex = useRouterState({
    select: (s) => s.location.pathname.replace(/\/$/, "") === "/settings",
  });

  return (
    <div className="flex h-full min-h-0 min-w-0">
      <aside
        className="bg-bg-sunken/50 border-border hidden w-56 shrink-0
          overflow-y-auto border-r px-3 py-4 md:block"
      >
        <SettingsNav />
      </aside>
      <div
        className="flex min-h-0 min-w-0 flex-1 flex-col items-center
          overflow-y-auto px-4 max-lg:pb-(--bottom-nav-space)"
      >
        <div className="w-full max-w-5xl">
          {!isIndex && (
            <div className="-mb-1 pt-4 md:hidden">
              <BackLink to="/settings">Settings</BackLink>
            </div>
          )}
          <Outlet />
        </div>
      </div>
    </div>
  );
}
