import { Button, ServerError } from "@reservations/components";
import { settingsMutations } from "@reservations/jabulani/api/settings";
import { isLocationComplete } from "@reservations/jabulani/lib";
import { useMutation } from "@tanstack/react-query";
import { lazyRouteComponent } from "@tanstack/react-router";
import { Suspense, useState } from "react";

const LocationEditor = lazyRouteComponent(
  () => import("@reservations/jabulani/components/LocationEditor.jsx")
);

export default function LocationPicker({
  merchantId,
  isSubmitDone,
  isCompleted,
  redirect,
}) {
  const [location, setLocation] = useState(null);
  const createLocation = useMutation(
    settingsMutations.createLocation(merchantId)
  );
  const [serverError, setServerError] = useState("");

  function submitHandler() {
    if (!isLocationComplete(location)) return;

    setServerError("");

    createLocation.mutate(
      {
        country: location.country,
        country_code: location.country_code,
        region: location.region,
        city: location.city,
        postal_code: location.postal_code,
        address: location.address,
        geo_point: location.geo_point,
        geocoding_provider: location.geocoding_provider,
        provider_place_id: location.provider_place_id,
        formatted_location: location.formatted_location.trim(),
      },
      {
        onSuccess: () => {
          isCompleted(true);
          isSubmitDone(true);
          redirect();
        },
        onError: (error) => setServerError(error.message),
      }
    );
  }

  return (
    <div
      className="bg-bg-raised h-fit max-w-3xl overflow-hidden rounded-lg
        shadow-lg"
    >
      <div className="px-4 py-6">
        <ServerError error={serverError} />
        <h1 className="text-fg mb-2 text-3xl font-bold">
          Where is your business located?
        </h1>
        <p className="text-fg-muted">
          Enter the address customers should see, then place the pin at the
          exact entrance.
        </p>
      </div>
      <div className="flex flex-col gap-5 p-4">
        <Suspense
          fallback={
            <div className="bg-bg-sunken h-96 animate-pulse rounded-lg" />
          }
        >
          <LocationEditor value={location} onChange={setLocation} />
        </Suspense>
        <Button
          styles="w-full py-2"
          variant="primary"
          buttonText="Continue"
          disabled={!isLocationComplete(location)}
          isLoading={createLocation.isPending}
          onClick={submitHandler}
        />
      </div>
    </div>
  );
}
