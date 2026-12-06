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
import { CURRENCIES } from "@reservations/jabulani/lib";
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
  const currency = CURRENCIES[currencyCode];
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
              Switch to {currency?.name}?
            </h2>
            <p className="text-fg-muted text-sm">
              Prices are not converted. Each price keeps its amount and is shown
              in {currency?.plural}. Existing bookings keep the currency they
              were booked in.
            </p>
          </div>

          {isLoading && (
            <div className="flex h-32 items-center justify-center">
              <Loading />
            </div>
          )}
          {error && <ServerError error={error.message} />}

          {preview &&
            (preview.services.length > 0 ? (
              <div className="flex flex-col gap-2">
                {preview.rounded_count > 0 && (
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Icon
                      icon={Alert02Icon}
                      styles="size-4.5 text-fg-warning shrink-0"
                      aria-hidden="true"
                    />
                    {preview.rounded_count === 1
                      ? "1 price will be rounded"
                      : `${preview.rounded_count} prices will be rounded`}
                  </p>
                )}
                <PriceTable services={preview.services} />
              </div>
            ) : (
              <p className="text-fg-muted text-sm">
                None of your services have a price yet.
              </p>
            ))}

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

// Rows are subgrids of one grid, so the price columns line up across rows
const rowStyles = "col-span-full grid grid-cols-subgrid @max-xs:gap-y-1";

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
            <div role="row" className={rowStyles}>
              <span
                role="cell"
                className="self-start break-words @max-xs:col-span-full"
              >
                {service.name}
              </span>
              <Prices price={service.price} />
            </div>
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
    <div role="row" className={rowStyles}>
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
    </div>
  );
}

function Prices({ price }) {
  const priceStyles = "self-start text-right whitespace-nowrap tabular-nums";

  if (!price) {
    return (
      <>
        <span
          role="cell"
          className={`${priceStyles} text-fg-muted @max-xs:col-start-2`}
        >
          –
        </span>
        <span role="cell" className={`${priceStyles} text-fg-muted`}>
          –
        </span>
      </>
    );
  }

  return (
    <>
      <span
        role="cell"
        className={`${priceStyles} text-fg-muted decoration-fg-muted/60
          line-through @max-xs:col-start-2`}
      >
        {price.old_price}
      </span>
      <span
        role="cell"
        className={`${priceStyles} ${
          price.is_rounded ? "text-fg-warning font-semibold" : "text-fg-muted"
          }`}
      >
        {price.new_price}
      </span>
    </>
  );
}
