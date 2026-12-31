import { Loading, ServerError } from "@reservations/components";
import { useAuth } from "@reservations/jabulani/lib";
import { BOOKING_STATUS_OPTIONS } from "@reservations/lib";
import { customerQueries } from "@reservations/jabulani/api/customers";
import { useQuery } from "@tanstack/react-query";
import { lazyRouteComponent } from "@tanstack/react-router";
import { Suspense } from "react";

export const BookingDonutChart = lazyRouteComponent(
  () => import("./BookingDonutChart")
);

export default function CustomerStats({ customerId }) {
  const { merchantId } = useAuth();
  const {
    data: stats,
    isLoading,
    isLoadingError,
    error,
  } = useQuery(customerQueries.stats(merchantId, customerId));

  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold">Overview</h2>
      {isLoadingError ? (
        <ServerError error={error.message} />
      ) : isLoading || !stats ? (
        <Loading />
      ) : (
        <CustomerStatsContent stats={stats} />
      )}
    </section>
  );
}

function CustomerStatsContent({ stats }) {
  const counts = {
    booked: stats.times_booked,
    confirmed: stats.times_confirmed,
    completed: stats.times_completed,
    cancelled: stats.times_cancelled,
    "no-show": stats.times_no_show,
  };
  const statuses = BOOKING_STATUS_OPTIONS.map(({ value: status, label }) => ({
    status,
    label,
    value: counts[status],
  }));

  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-center">
      <div className="h-40 w-40 shrink-0 self-center md:self-auto">
        <Suspense fallback={<DonutPlaceholder />}>
          <BookingDonutChart statuses={statuses} />
        </Suspense>
      </div>

      <div
        className="border-border grid flex-1 grid-cols-2 gap-x-6 gap-y-5
          border-t pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-6
          lg:grid-cols-4"
      >
        <Insight
          label="First booking"
          value={formatFirstBookingDate(stats.first_booking)}
        />
        <Insight
          label="Completed value"
          value={formatCompletedValues(stats.completed_values)}
        />
        <Insight
          label="Favorite service"
          value={stats.favorite_service ?? "—"}
        />
        <Insight
          label="Next booking"
          value={formatBookingDate(stats.next_booking)}
        />
      </div>
    </div>
  );
}

function Insight({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-fg-muted text-sm">{label}</p>
      <p className="mt-1 truncate font-medium" title={value}>
        {value}
      </p>
    </div>
  );
}

function formatBookingDate(dateString) {
  if (!dateString) return "None scheduled";

  return new Date(dateString).toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatFirstBookingDate(dateString) {
  if (!dateString) return "No bookings yet";

  return new Date(dateString).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCompletedValues(values) {
  if (!values?.length) return "—";

  return values.map(({ formatted_value }) => formatted_value).join(" + ");
}

function DonutPlaceholder() {
  return (
    <div className="size-full p-3">
      <div
        className="border-bg-sunken size-full animate-pulse rounded-full
          border-16"
      />
    </div>
  );
}
