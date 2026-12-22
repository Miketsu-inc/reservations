import { MenuBackLink } from "@reservations/jabulani/components";
import { useWindowSize } from "@reservations/lib";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { SettingsList } from "./-components/SettingsMenu";

export const Route = createFileRoute("/_authenticated/_sidepanel/settings/")({
  component: SettingsIndex,
});

// desktop always shows a settings page next to the menu, phones get the menu as a page
function SettingsIndex() {
  const { windowSize } = useWindowSize();

  if (windowSize !== "sm") {
    return <Navigate to="/settings/merchant" replace />;
  }

  return (
    <div className="pt-4 pb-8">
      <MenuBackLink />
      <h1 className="pb-4 text-xl font-semibold">Settings</h1>
      <SettingsList />
    </div>
  );
}
