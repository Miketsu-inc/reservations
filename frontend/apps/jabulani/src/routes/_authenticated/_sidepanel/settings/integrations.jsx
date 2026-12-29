import { GoogleIcon } from "@reservations/assets";
import { Button, Card } from "@reservations/components";
import { useAuth } from "@reservations/jabulani/lib";
import { JABULANI_URL } from "@reservations/lib";
import { createFileRoute } from "@tanstack/react-router";
import SettingsPageHeader from "./-components/SettingsPageHeader";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/settings/integrations"
)({
  staticData: {
    overlay: { kind: "page", title: "Integrations", closeTo: "/settings" },
  },
  component: IntegrationsPage,
});

function IntegrationsPage() {
  const { merchantId } = useAuth();

  return (
    <div className="flex flex-col gap-6 pb-8">
      <SettingsPageHeader
        title="Integrations"
        description="Connect the tools you already use."
      />
      <Card styles="flex flex-row justify-between items-center gap-2">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">Two-way calendar sync</span>
          <p className="text-fg-muted text-sm">
            Events will be automatically synced between your Google calendar and
            our system
          </p>
        </div>
        <Button
          variant="secondary"
          styles="py-2 pr-3.5 pl-3 text-sm"
          buttonText="Sync"
          onClick={() =>
            window.location.assign(
              `${JABULANI_URL}/api/v1/merchants/${merchantId}/integrations/google/calendar`
            )
          }
        >
          <GoogleIcon styles="size-5 fill-fg mr-2" />
        </Button>
      </Card>
    </div>
  );
}
