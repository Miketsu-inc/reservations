import { Alert02Icon } from "@hugeicons/core-free-icons";
import {
  Avatar,
  Button,
  Icon,
  Loading,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ServerError,
} from "@reservations/components";
import { settingsQueries } from "@reservations/jabulani/api/settings";
import { currencyName } from "@reservations/jabulani/lib";
import { toAvatar } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";

export default function CurrencyChangeDialog({
  open,
  onOpenChange,
  merchantId,
  currencyCode,
  onConfirm,
  isSaving,
  saveError,
}) {
  const {
    data: preview,
    isLoading,
    error,
  } = useQuery({
    ...settingsQueries.currencyChangePreview(merchantId, currencyCode),
    enabled: open && !!currencyCode,
  });

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent styles="sm:w-[34rem]!">
        <div className="flex w-full flex-col gap-5 p-4 md:p-6">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg font-semibold">
              Switch to {currencyName(currencyCode)}?
            </h2>
            <p className="text-fg-muted text-sm">
              Prices are not converted, each one keeps its amount and only the
              currency changes. Existing bookings keep the currency they were
              booked in.
            </p>
          </div>

          {isLoading && (
            <div className="flex h-32 items-center justify-center">
              <Loading />
            </div>
          )}
          {error && <ServerError error={error.message} />}

          {preview && <PreviewSummary preview={preview} />}

          {saveError && <ServerError error={saveError.message} />}

          <div
            className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"
          >
            <ResponsiveDialogClose asChild>
              <Button
                type="button"
                variant="secondary"
                styles="px-4 py-2 text-sm"
                buttonText="Cancel"
              />
            </ResponsiveDialogClose>
            <Button
              type="button"
              variant="primary"
              styles="px-4 py-2 text-sm"
              buttonText={`Switch to ${currencyCode}`}
              disabled={!preview}
              isLoading={isSaving}
              onClick={onConfirm}
            />
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

// Only the rounded prices are listed, the others keep their amount
function PreviewSummary({ preview }) {
  const { rounded_count: roundedCount, unlisted_count: unlistedCount } =
    preview;

  if (roundedCount === 0) {
    return (
      <p className="text-fg-muted text-sm">
        {unlistedCount === 0
          ? "None of your services have a price yet."
          : unlistedCount === 1
            ? "Your price keeps its amount, it doesn't need rounding."
            : `All ${unlistedCount} of your prices keep their amount, none of them need rounding.`}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Icon
          icon={Alert02Icon}
          styles="size-4.5 text-fg-warning shrink-0"
          aria-hidden="true"
        />
        {roundedCount === 1
          ? "1 price will be rounded"
          : `${roundedCount} prices will be rounded`}
      </p>
      <PriceTable services={preview.services} />
      {unlistedCount > 0 && (
        <p className="text-fg-muted text-sm">
          {unlistedCount === 1
            ? "1 other price keeps its amount."
            : `${unlistedCount} other prices keep their amount.`}
        </p>
      )}
    </div>
  );
}

function PriceTable({ services }) {
  return (
    <div
      className="border-border @container overflow-hidden rounded-lg border
        text-[13px]/5 sm:text-sm/5 lg:max-h-[min(24rem,45vh)]
        lg:overflow-y-auto"
    >
      <div
        role="table"
        className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-2.5
          sm:gap-x-5"
      >
        <div
          role="row"
          className="bg-bg-sunken text-fg-muted sticky top-0 z-10 col-span-full
            grid grid-cols-subgrid px-3 py-2 text-xs sm:px-4"
        >
          <span role="columnheader">Service</span>
          <span role="columnheader" className="text-right">
            Now
          </span>
          <span role="columnheader" className="text-right">
            After
          </span>
        </div>
        {services.map((service) => (
          <div
            key={service.id}
            role="rowgroup"
            className="border-border col-span-full grid grid-cols-subgrid
              gap-y-2.5 border-t px-3 py-2.5 sm:px-4"
          >
            <PriceRow>
              <span
                role="cell"
                className="self-start break-words @max-xs:col-span-full"
              >
                {service.name}
              </span>
              <Prices price={service.price} />
            </PriceRow>
            {service.employee_prices.map((employeePrice) => (
              <EmployeePriceRow
                key={employeePrice.employee_id}
                employeePrice={employeePrice}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmployeePriceRow({ employeePrice }) {
  const { img, initials, name } = toAvatar(employeePrice);

  return (
    <PriceRow>
      <span
        role="cell"
        className="text-fg-muted flex min-w-0 items-start gap-2 self-start pl-2
          sm:pl-3 @max-xs:col-span-full"
      >
        <Avatar
          styles="size-5! shrink-0 text-[9px]!"
          img={img}
          initials={initials}
        />
        <span className="min-w-0 break-words">{name}</span>
      </span>
      <Prices price={employeePrice} />
    </PriceRow>
  );
}

// Rows are subgrids of one grid, so the price columns line up across rows
function PriceRow({ children }) {
  return (
    <div
      role="row"
      className="col-span-full grid grid-cols-subgrid @max-xs:gap-y-1"
    >
      {children}
    </div>
  );
}

function Prices({ price }) {
  return (
    <>
      <PriceCell
        styles={`text-fg-muted @max-xs:col-start-2 ${
          price ? "decoration-fg-muted/60 line-through" : ""
        }`}
      >
        {price?.old_price ?? "–"}
      </PriceCell>
      <PriceCell
        styles={
          price?.is_rounded ? "text-fg-warning font-semibold" : "text-fg-muted"
        }
      >
        {price?.new_price ?? "–"}
      </PriceCell>
    </>
  );
}

function PriceCell({ styles, children }) {
  return (
    <span
      role="cell"
      className={`self-start text-right whitespace-nowrap tabular-nums
        ${styles}`}
    >
      {children}
    </span>
  );
}
