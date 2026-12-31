import { ServerError } from "@reservations/components";
import { customerQueries } from "@reservations/jabulani/api/customers";
import { createFileRoute } from "@tanstack/react-router";
import CustomerBookings from "./-components/CustomerBookings";
import CustomerProfile from "./-components/CustomerProfile";
import CustomerStats, { BookingDonutChart } from "./-components/CustomerStats";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/customers/$customerId/"
)({
  component: CustomerDetailsPage,
  loader: ({
    params,
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    void queryClient
      .query(customerQueries.detail(merchantId, params.customerId))
      .catch(() => {});
    void queryClient
      .query(customerQueries.stats(merchantId, params.customerId))
      .catch(() => {});
    void queryClient
      .infiniteQuery(customerQueries.bookings(merchantId, params.customerId))
      .catch(() => {});
    void BookingDonutChart.preload?.();
  },
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function CustomerDetailsPage() {
  const { customerId } = Route.useParams();

  return (
    <div className="flex justify-center">
      <div
        className="flex w-full max-w-4xl flex-col gap-10 px-3 pb-4 sm:px-5
          sm:pb-6"
      >
        <CustomerProfile customerId={customerId} />
        <CustomerStats customerId={customerId} />
        <CustomerBookings customerId={customerId} route={Route} />
      </div>
    </div>
  );
}
