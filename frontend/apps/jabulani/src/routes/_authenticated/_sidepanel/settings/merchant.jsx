import {
  Loading,
  Select,
  ServerError,
  Textarea,
} from "@reservations/components";
import { currencyQueries } from "@reservations/jabulani/api/currencies";
import {
  settingsMutations,
  settingsQueries,
} from "@reservations/jabulani/api/settings";
import {
  ACTIONS,
  currencyName,
  useAuth,
  useCurrencies,
} from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import CurrencyChangeDialog from "./-components/CurrencyChangeDialog";
import DangerZone from "./-components/DangerZone";
import LogoUpload from "./-components/LogoUpload";
import SettingsPageHeader from "./-components/SettingsPageHeader";
import SettingsAction from "./-components/SettingsAction";
import SettingsSection from "./-components/SettingsSection";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/settings/merchant"
)({
  staticData: {
    overlay: { kind: "page", title: "Profile", closeTo: "/settings" },
  },
  component: MerchantPage,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await Promise.all([
      queryClient.query({
        ...settingsQueries.merchantProfile(merchantId),
        staleTime: "static",
      }),
      queryClient.query({ ...currencyQueries.list(), staleTime: "static" }),
    ]);
  },
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function MerchantPage() {
  const { merchantId, can } = useAuth();
  const router = useRouter();
  const { showToast } = useToast();
  const { data: profileSettings, isLoading } = useQuery(
    settingsQueries.merchantProfile(merchantId)
  );
  const [changes, setChanges] = useState({});
  const [showCurrencyDialog, setShowCurrencyDialog] = useState(false);
  const currencyOptions = useCurrencies().map(({ code }) => ({
    label: `${currencyName(code)} (${code})`,
    value: code,
  }));

  const merchantInfo = { ...profileSettings, ...changes };
  // optional chaining keeps React Compiler's memo checks from crashing before it's loaded
  const savedCurrencyCode = profileSettings?.currency_code;
  const hasUnsavedChanges = Object.keys(changes).length > 0;

  const updateMutation = useMutation(
    settingsMutations.updateMerchantProfile(merchantId)
  );

  function saveChanges() {
    const currencyChanged = merchantInfo.currency_code !== savedCurrencyCode;

    updateMutation.mutate(merchantInfo, {
      onSuccess: async () => {
        setChanges({});
        setShowCurrencyDialog(false);
        // the auth context holds the currency
        if (currencyChanged) await router.invalidate();
        showToast({
          message: "Merchant profile updated successfully",
          variant: "success",
        });
      },
    });
  }

  function handleSave() {
    if (merchantInfo.currency_code !== savedCurrencyCode) {
      updateMutation.reset();
      setShowCurrencyDialog(true);
    } else {
      saveChanges();
    }
  }

  const canEditLogo = can.do(ACTIONS.EDIT_SETTINGS);

  function handleInputData({ name, value }) {
    setChanges((current) => ({ ...current, [name]: value }));
  }

  if (isLoading) return <Loading />;

  return (
    <div className="flex flex-col gap-12 pb-8">
      <CurrencyChangeDialog
        open={showCurrencyDialog}
        onOpenChange={setShowCurrencyDialog}
        merchantId={merchantId}
        currencyCode={merchantInfo.currency_code}
        onConfirm={saveChanges}
        isSaving={updateMutation.isPending}
        saveError={updateMutation.error}
      />
      <SettingsPageHeader
        title="Merchant profile"
        description="Manage the information customers see on your public booking page."
        action={
          <SettingsAction
            buttonText="Save"
            onClick={handleSave}
            disabled={!hasUnsavedChanges}
            isLoading={updateMutation.isPending}
            error={updateMutation.error}
          />
        }
      />

      {canEditLogo && (
        <SettingsSection
          title="Logo"
          description={
            <>
              Shown on your booking page and in link previews. Photos of your
              business are managed in the{" "}
              <Link
                from={Route.fullPath}
                to="/settings/location"
                className="text-fg-primary font-medium hover:underline"
              >
                location settings
              </Link>
              .
            </>
          }
        >
          <LogoUpload
            img={profileSettings.logo_url}
            alt="Logo"
            uploadMutation={settingsMutations.uploadLogo(merchantId)}
            removeMutation={settingsMutations.removeLogo(merchantId)}
          >
            <p className="text-fg-muted max-w-sm text-sm">
              A square image works best, at least 512 × 512 px. JPG, PNG or
              WebP, up to 10 MB.
            </p>
          </LogoUpload>
        </SettingsSection>
      )}

      <SettingsSection
        title="About your business"
        description="Use clear, customer-facing language. All fields are optional."
      >
        <div className="grid gap-5">
          <Textarea
            styles="p-3 max-h-96 min-h-28 w-full"
            id="introduction"
            placeholder="A short introduction to your business"
            name="introduction"
            required={false}
            maxLength={200}
            labelText="Introduction"
            value={merchantInfo.introduction}
            inputData={handleInputData}
          />
          <Textarea
            styles="p-3 max-h-72 min-h-24 w-full"
            id="announcement"
            placeholder="Share an important update with customers"
            name="announcement"
            required={false}
            maxLength={200}
            labelText="Announcement"
            value={merchantInfo.announcement}
            inputData={handleInputData}
          />
          <Textarea
            styles="p-3 max-h-96 min-h-28 w-full"
            id="about_us"
            placeholder="Tell customers more about your team and services"
            name="about_us"
            required={false}
            maxLength={1000}
            labelText="About us"
            value={merchantInfo.about_us}
            inputData={handleInputData}
          />
        </div>
      </SettingsSection>

      <SettingsSection
        title="Visit and payment information"
        description="Help customers prepare before they arrive."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Textarea
            styles="p-3 max-h-48 min-h-24 w-full"
            id="payment_info"
            placeholder="Accepted payment methods or payment instructions"
            name="payment_info"
            required={false}
            maxLength={500}
            labelText="Payment information"
            value={merchantInfo.payment_info}
            inputData={handleInputData}
          />
          <Textarea
            styles="p-3 max-h-48 min-h-24 w-full"
            id="parking_info"
            placeholder="Parking, entrance, or arrival instructions"
            name="parking_info"
            required={false}
            maxLength={500}
            labelText="Arrival and parking information"
            value={merchantInfo.parking_info}
            inputData={handleInputData}
          />
        </div>
      </SettingsSection>
      <SettingsSection
        title="Currency"
        description="The currency of your service prices and new bookings."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Select
            id="currency_code"
            name="currency_code"
            labelText="Currency"
            options={currencyOptions}
            value={merchantInfo.currency_code}
            onSelect={(option) =>
              handleInputData({ name: "currency_code", value: option.value })
            }
          />
        </div>
      </SettingsSection>
      {(can.do(ACTIONS.RENAME_MERCHANT) || can.do(ACTIONS.DELETE_MERCHANT)) && (
        <DangerZone />
      )}
    </div>
  );
}
