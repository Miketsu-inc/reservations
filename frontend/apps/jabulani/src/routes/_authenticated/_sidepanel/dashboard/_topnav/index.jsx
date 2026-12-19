import {
  Card,
  ServerError,
  Toggle,
  ToggleGroup,
} from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { useAuth } from "@reservations/jabulani/lib";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import DashboardBookingsList from "../../-components/DashboardBookingsList";
import DashboardStatistics from "../../-components/DashboardStatistics";
import OverviewDashboard from "../../-components/OverviewDashboard";
import RevenueChart from "../../-components/RevenueChart";

const DEFAULT_PERIOD = 7;

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/dashboard/_topnav/"
)({
  component: DashboardPage,
  loader: ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    void queryClient
      .query(dashboardQueries.statistics(merchantId, DEFAULT_PERIOD))
      .catch(() => {});
    void queryClient
      .query(dashboardQueries.revenue(merchantId, DEFAULT_PERIOD))
      .catch(() => {});
    void queryClient
      .query(dashboardQueries.bookings(merchantId, "upcoming"))
      .catch(() => {});
    void queryClient
      .query(dashboardQueries.bookings(merchantId, "latest"))
      .catch(() => {});
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function DashboardPage() {
  const { role } = useAuth();

  if (role === "owner") {
    return <OverviewDashboard showRevenue />;
  }

  if (role === "admin") {
    return <OverviewDashboard />;
  }

  return <MerchantDashboard />;
}

function MerchantDashboard() {
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const { merchantId } = useAuth();

  return (
    <div className="flex h-full flex-col px-4 pt-4 lg:h-[90svh]">
      <div className="flex flex-row items-center justify-between pb-3">
        <h1 className="text-xl font-semibold">Your dashboard</h1>
        <ToggleGroup
          styles="text-sm"
          variant="segmented"
          value={period}
          onValueChange={setPeriod}
        >
          <Toggle value={7}>7 days</Toggle>
          <Toggle value={30}>30 days</Toggle>
        </ToggleGroup>
      </div>
      <div className="flex h-full w-full flex-col gap-4 lg:flex-row lg:gap-6">
        <div className="flex h-full flex-1 flex-col gap-4 lg:max-w-1/2">
          <div className="flex h-fit flex-col gap-4">
            <DashboardStatistics merchantId={merchantId} period={period} />
            <Card styles="flex h-80 flex-col gap-2">
              <RevenueChart merchantId={merchantId} period={period} />
            </Card>
          </div>
        </div>
        <div className="flex h-full flex-1 flex-col gap-3 lg:max-w-1/2">
          <h2 className="text-fg-muted text-sm">Upcoming bookings</h2>
          <div className="flex max-h-1/2 flex-col gap-2 rounded-lg">
            <DashboardBookingsList
              merchantId={merchantId}
              view="upcoming"
              route={Route}
            />
          </div>
          <h2 className="text-fg-muted text-sm">Latest bookings</h2>
          <div className="flex max-h-1/2 flex-col gap-2 rounded-lg">
            <DashboardBookingsList
              merchantId={merchantId}
              view="latest"
              route={Route}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
