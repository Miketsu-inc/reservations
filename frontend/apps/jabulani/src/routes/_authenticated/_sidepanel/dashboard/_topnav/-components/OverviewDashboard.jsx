import { Toggle, ToggleGroup } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import MetricsCard from "./MetricsCard";
import ReviewsCard from "./ReviewsCard";
import TeamCard from "./TeamCard";
import TimeOffCard from "./TimeOffCard";
import { moneyFormatter } from "./ui";

export const DEFAULT_PERIOD = 7;

function greeting(firstName) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return firstName ? `Good ${part}, ${firstName}` : `Good ${part}`;
}

export default function OverviewDashboard() {
  const { merchantId, can, firstName } = useAuth();
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const overview = useQuery(dashboardQueries.overview(merchantId, period));

  const showRevenue =
    overview.data?.show_revenue ?? can.do(ACTIONS.VIEW_REVENUE);

  const currency = overview.data?.currency_code;
  const money = useMemo(() => moneyFormatter(currency ?? "HUF"), [currency]);

  return (
    <div className="flex w-full flex-col gap-4 p-4 2xl:min-h-[680px] 2xl:flex-1">
      <header className="flex items-center justify-between gap-4">
        <h1 className="truncate text-2xl font-semibold tracking-tight">
          {greeting(firstName)}
        </h1>
        <ToggleGroup
          styles="text-sm"
          variant="segmented"
          value={period}
          onValueChange={(value) => value && setPeriod(value)}
        >
          <Toggle value={7}>7 days</Toggle>
          <Toggle value={30}>30 days</Toggle>
        </ToggleGroup>
      </header>

      <div
        className="grid grid-cols-1 gap-4 md:grid-flow-row-dense md:grid-cols-2
          2xl:min-h-0 2xl:flex-1 2xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]
          2xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]"
      >
        <MetricsCard
          overview={overview}
          period={period}
          showRevenue={showRevenue}
          money={money}
          styles="md:col-span-2 2xl:col-span-1"
        />

        <ReviewsCard
          merchantId={merchantId}
          styles="min-h-80 max-h-[26rem] 2xl:min-h-0 2xl:max-h-none"
        />

        <TeamCard
          overview={overview}
          showRevenue={showRevenue}
          money={money}
          styles="md:col-span-2 2xl:col-span-1"
        />

        <TimeOffCard
          merchantId={merchantId}
          styles="min-h-80 max-h-[26rem] 2xl:min-h-0 2xl:max-h-none"
        />
      </div>
    </div>
  );
}
