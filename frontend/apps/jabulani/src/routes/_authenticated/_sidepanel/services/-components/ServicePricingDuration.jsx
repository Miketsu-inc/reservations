import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon, Input, Select } from "@reservations/components";
import { useAuth, useCurrencyStep } from "@reservations/jabulani/lib";
import ServicePhases from "./ServicePhases";

const priceTypeOptions = [
  { label: "fixed", value: "fixed" },
  { label: "from", value: "from" },
  { label: "free", value: "free" },
];

export function ServicePricingDuration({ service, setService, onUpdate }) {
  const { currencyCode } = useAuth();
  const priceStep = useCurrencyStep(currencyCode);
  const isGroupService = service.booking_type !== "appointment";

  return (
    <div className="flex h-fit flex-col gap-6">
      <div className="flex w-full gap-4 sm:grid sm:grid-cols-2">
        <Input
          styles="peer flex-1 w-full"
          id="price"
          name="price"
          type="number"
          min={0}
          max={1000000}
          step={priceStep}
          labelText={isGroupService ? "Price (per person)" : "Price"}
          placeholder={service.price_type === "free" ? "0" : "1000"}
          required={false}
          value={service.price?.number || ""}
          disabled={service.price_type === "free"}
          inputData={(data) =>
            onUpdate({
              price: {
                number: data.value,
                currency: currencyCode,
              },
            })
          }
        >
          <p
            className={`border-border-strong peer-disabled:text-fg-muted
              peer-disabled:border-border peer-disabled:bg-bg-sunken bg-bg-input
              rounded-r-lg border px-4 py-2 md:py-1.5`}
          >
            {currencyCode}
          </p>
        </Input>
        <label className="flex w-auto flex-col">
          <div className="flex items-center gap-2 pb-1">
            <span className="text-sm">Price Note</span>
            <Icon icon={InformationCircleIcon} styles="size-4 text-fg-muted" />
          </div>
          <Select
            value={service.price_type}
            styles="w-28! sm:w-full!"
            options={priceTypeOptions}
            onSelect={(option) => {
              if (option.value === "free") {
                onUpdate({
                  price: {
                    number: 0,
                    currency: currencyCode,
                  },
                });
              }
              onUpdate({
                price_type: option.value,
              });
            }}
          />
        </label>
      </div>
      <ServicePhases service={service} setService={setService} />
    </div>
  );
}
