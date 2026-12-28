import { Loading, ServerError } from "@reservations/components";
import {
  settingsMutations,
  settingsQueries,
} from "@reservations/jabulani/api/settings";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import SchedulingSettings from "./-components/SchedulingSettings";
import SettingsPageHeader from "./-components/SettingsPageHeader";
import SettingsAction from "./-components/SettingsAction";
import SettingsSection from "./-components/SettingsSection";

const approvalOptions = [
  {
    value: "auto",
    name: "Automatic",
    description: "Confirm every booking immediately.",
  },
  {
    value: "manual",
    name: "Manual",
    description: "Require approval for every booking request.",
  },
  {
    value: "manual_for_new",
    name: "Manual for new customers",
    description: "Only require approval for first-time customers.",
  },
];

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/settings/scheduling"
)({
  staticData: {
    overlay: { kind: "page", title: "Scheduling", closeTo: "/settings" },
  },
  component: SchedulingPage,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await queryClient.query({
      ...settingsQueries.scheduling(merchantId),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function SchedulingPage() {
  const { merchantId } = useAuth();
  const { showToast } = useToast();
  const { data: savedSettings, isLoading } = useQuery(
    settingsQueries.scheduling(merchantId)
  );
  const [changes, setChanges] = useState({});
  const settings = { ...savedSettings, ...changes };

  const updateMutation = useMutation(
    settingsMutations.updateScheduling(merchantId)
  );

  function handleSave() {
    updateMutation.mutate(settings, {
      onSuccess: () => {
        setChanges({});
        showToast({
          message: "Scheduling settings updated successfully",
          variant: "success",
        });
      },
    });
  }

  function handleChange({ name, value }) {
    setChanges((current) => ({ ...current, [name]: value }));
  }

  if (isLoading) return <Loading />;

  return (
    <div className="flex flex-col gap-12 pb-8">
      <SettingsPageHeader
        title="Scheduling"
        description="Set the default booking rules used by your services. Individual services can override these defaults."
        action={
          <SettingsAction
            buttonText="Save"
            onClick={handleSave}
            disabled={Object.keys(changes).length === 0}
            isLoading={updateMutation.isPending}
            error={updateMutation.error}
          />
        }
      />

      <SchedulingSettings settings={settings} onChange={handleChange} />

      <SettingsSection
        title="Booking approval"
        description="Choose when a booking request becomes confirmed."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {approvalOptions.map((option) => {
            const active = settings.approval_policy === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  handleChange({
                    name: "approval_policy",
                    value: option.value,
                  })
                }
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? "border-primary/60 bg-primary-subtle"
                    : "border-border bg-bg-raised hover:border-border-strong"
                }`}
              >
                <span className="text-fg block text-sm font-semibold">
                  {option.name}
                </span>
                <span className="text-fg-muted mt-1 block text-xs leading-5">
                  {option.description}
                </span>
              </button>
            );
          })}
        </div>
      </SettingsSection>
    </div>
  );
}
