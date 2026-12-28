import { FormOverlay } from "@reservations/jabulani/components";
import {
  createFileRoute,
  Outlet,
  useChildMatches,
} from "@tanstack/react-router";
import {
  getSettingsLabel,
  SettingsNav,
} from "./settings/-components/SettingsMenu";

export const Route = createFileRoute("/_authenticated/_sidepanel/settings")({
  component: SettingsLayout,
});

function SettingsLayout() {
  const page = useChildMatches({
    select: (matches) => matches.at(-1)?.pathname.replace(/\/$/, ""),
  });

  return (
    <div className="flex min-h-full min-w-0 shrink-0">
      <aside
        className="bg-bg-sunken/50 border-border hidden w-56 shrink-0 border-r
          px-3 lg:block"
      >
        <div className="sticky top-0 py-4">
          <SettingsNav />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col items-center px-4">
        <div className="w-full max-w-5xl">
          {page === "/settings" ? (
            <Outlet />
          ) : (
            <FormOverlay
              key={page}
              title={getSettingsLabel(page)}
              closeTo="/settings"
              isSubPage
            >
              <div className="max-lg:px-4">
                <Outlet />
              </div>
            </FormOverlay>
          )}
        </div>
      </div>
    </div>
  );
}
