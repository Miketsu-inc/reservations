import { RefreshCwIcon } from "@hugeicons/core-free-icons";
import { Button, Icon, Toggle, ToggleGroup } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  PERIOD_KEY,
  PERIODS,
  REFRESH_INTERVAL,
  storedPeriod,
} from "./dashboardConfig";
import MetricsCard from "./MetricsCard";
import ReviewsCard from "./ReviewsCard";
import TeamCard from "./TeamCard";
import TimeOffCard from "./TimeOffCard";

const MIN_SPIN_MS = 500;

function greeting(firstName) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return firstName ? `Good ${part}, ${firstName}` : `Good ${part}`;
}

export default function OverviewDashboard() {
  const { merchantId, can, firstName } = useAuth();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState(storedPeriod);
  const overview = useQuery({
    ...dashboardQueries.overview(merchantId, period),
    refetchInterval: REFRESH_INTERVAL,
  });

  const showRevenue =
    overview.data?.show_revenue ?? can.do(ACTIONS.VIEW_REVENUE);

  function preloadPeriod(days) {
    void queryClient
      .query({
        ...dashboardQueries.overview(merchantId, days),
        staleTime: REFRESH_INTERVAL,
      })
      .catch(() => {});
  }

  function changePeriod(value) {
    if (!value) {
      return;
    }
    localStorage.setItem(PERIOD_KEY, value);
    setPeriod(value);
  }

  return (
    <div className="flex w-full flex-col gap-4 p-4 2xl:min-h-170 2xl:flex-1">
      <header
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3"
      >
        <h1 className="min-w-0 text-lg font-semibold tracking-tight sm:text-2xl">
          {greeting(firstName)}
        </h1>
        <div className="flex items-center gap-2">
          <RefreshButton merchantId={merchantId} />
          <ToggleGroup
            styles="text-xs sm:text-sm"
            variant="segmented"
            value={period}
            onValueChange={changePeriod}
          >
            {PERIODS.map((days) => (
              <Toggle
                key={days}
                value={days}
                onPointerEnter={() => preloadPeriod(days)}
              >
                {days} days
              </Toggle>
            ))}
          </ToggleGroup>
        </div>
      </header>

      <div
        className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:min-h-0 2xl:flex-1
          2xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]
          2xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <MetricsCard
          overview={overview}
          period={period}
          showRevenue={showRevenue}
          styles="md:col-span-2 2xl:col-span-1"
        />

        <TeamCard
          overview={overview}
          showRevenue={showRevenue}
          styles="md:col-span-2 2xl:col-span-1 2xl:row-start-2"
        />

        <TimeOffCard
          merchantId={merchantId}
          styles="min-h-80 max-h-104 2xl:min-h-0 2xl:max-h-none 2xl:col-start-2
            2xl:row-start-2"
        />

        <ReviewsCard
          merchantId={merchantId}
          styles="min-h-80 max-h-104 2xl:min-h-0 2xl:max-h-none 2xl:col-start-2
            2xl:row-start-1"
        />
      </div>
    </div>
  );
}

function RefreshButton({ merchantId }) {
  const queryClient = useQueryClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function refresh() {
    setIsRefreshing(true);
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: dashboardQueries.all(merchantId),
      }),
      queryClient.invalidateQueries({
        queryKey: reviewQueries.all(merchantId),
      }),
      // keeps the spin visible when the responses are instant
      new Promise((resolve) => setTimeout(resolve, MIN_SPIN_MS)),
    ]);
    setIsRefreshing(false);
  }

  return (
    <Button
      type="button"
      variant="secondary"
      styles="size-9.5 max-lg:hidden"
      aria-label="Refresh dashboard"
      disabled={isRefreshing}
      onClick={refresh}
    >
      <Icon
        icon={RefreshCwIcon}
        styles={`size-4.5 ${isRefreshing ? "animate-spin" : ""}`}
      />
    </Button>
  );
}
