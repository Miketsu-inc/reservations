import { Toggle, ToggleGroup } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import MetricsCard from "./MetricsCard";
import ReviewsCard from "./ReviewsCard";
import TeamCard from "./TeamCard";
import TimeOffCard from "./TimeOffCard";

const PERIODS = [7, 30];
const PERIOD_KEY = "dashboard_period";

export function storedPeriod() {
  const period = Number(localStorage.getItem(PERIOD_KEY));
  return PERIODS.includes(period) ? period : PERIODS[0];
}

function greeting(firstName) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return firstName ? `Good ${part}, ${firstName}` : `Good ${part}`;
}

export default function OverviewDashboard() {
  const { merchantId, can, firstName } = useAuth();
  const [period, setPeriod] = useState(storedPeriod);
  const overview = useQuery(dashboardQueries.overview(merchantId, period));

  const showRevenue =
    overview.data?.show_revenue ?? can.do(ACTIONS.VIEW_REVENUE);

  function changePeriod(value) {
    if (!value) {
      return;
    }
    localStorage.setItem(PERIOD_KEY, value);
    setPeriod(value);
  }

  return (
    <div
      className="short:gap-3 flex w-full flex-col gap-4 p-4 2xl:min-h-[680px]
        2xl:flex-1"
    >
      <header
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3"
      >
        <h1 className="min-w-0 text-xl font-semibold tracking-tight sm:text-2xl">
          {greeting(firstName)}
        </h1>
        <ToggleGroup
          styles="text-sm"
          variant="segmented"
          value={period}
          onValueChange={changePeriod}
        >
          {PERIODS.map((days) => (
            <Toggle key={days} value={days}>
              {days} days
            </Toggle>
          ))}
        </ToggleGroup>
      </header>

      <div
        className="short:gap-3 grid grid-cols-1 gap-4 md:grid-cols-2 2xl:min-h-0
          2xl:flex-1 2xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]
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
          styles="min-h-80 max-h-[26rem] 2xl:min-h-0 2xl:max-h-none
            2xl:col-start-2 2xl:row-start-2"
        />

        <ReviewsCard
          merchantId={merchantId}
          styles="min-h-80 max-h-[26rem] 2xl:min-h-0 2xl:max-h-none
            2xl:col-start-2 2xl:row-start-1"
        />
      </div>
    </div>
  );
}
