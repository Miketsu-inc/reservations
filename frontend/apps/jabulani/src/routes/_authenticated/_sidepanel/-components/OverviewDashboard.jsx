import { Toggle, ToggleGroup } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { authQueries } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { BarChart, MetricTabs, metricsFor } from "./dashboard/MetricsCard";
import ReviewsCard from "./dashboard/ReviewsCard";
import TeamCard from "./dashboard/TeamCard";
import TimeOffCard from "./dashboard/TimeOffCard";
import {
  Card,
  CardError,
  CardHeader,
  LoadingRows,
  moneyFormatter,
} from "./dashboard/ui";

export const DEFAULT_PERIOD = 7;

// The cards stack on phones, pair up from md and fill exactly one screen from
// 2xl up: chart and team on the left, reviews and time off on the right.
// Dense flow lets the two short cards share a row below 2xl.
const GRID = `grid grid-cols-1 gap-4 md:grid-flow-row-dense md:grid-cols-2
  2xl:min-h-0 2xl:flex-1 2xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]
  2xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]`;
const WIDE = "md:col-span-2 2xl:col-span-1";
// short lists shrink to fit below 2xl, empty states keep enough room
const SMALL = "min-h-80 max-h-[26rem] 2xl:min-h-0 2xl:max-h-none";

// owners and admins share this page, the API leaves revenue out for admins
function greeting(firstName) {
  const hour = new Date().getHours();
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return firstName ? `Good ${part}, ${firstName}` : `Good ${part}`;
}

export default function OverviewDashboard() {
  const { merchantId, can } = useAuth();
  const { data: user } = useQuery(authQueries.me());
  const [period, setPeriod] = useState(DEFAULT_PERIOD);
  const overview = useQuery(dashboardQueries.overview(merchantId, period));

  const showRevenue =
    overview.data?.show_revenue ?? can.do(ACTIONS.VIEW_REVENUE);
  const metrics = metricsFor(showRevenue);
  const [metricKey, setMetricKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];

  const currency = overview.data?.currency_code;
  const money = useMemo(() => moneyFormatter(currency ?? "HUF"), [currency]);

  return (
    <div className="flex w-full flex-col gap-4 p-4 2xl:min-h-[680px] 2xl:flex-1">
      <header className="flex items-center justify-between gap-4">
        <h1 className="truncate text-2xl font-semibold tracking-tight">
          {greeting(user?.first_name)}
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

      <div className={GRID}>
        <Card styles={WIDE}>
          {overview.isError ? (
            <CardError error={overview.error} />
          ) : overview.isLoading ? (
            <div className="min-h-72 flex-1">
              <LoadingRows />
            </div>
          ) : (
            <>
              <MetricTabs
                metrics={metrics}
                current={overview.data.current}
                previous={overview.data.previous}
                money={money}
                selected={metric.key}
                onSelect={setMetricKey}
              />
              <div
                className="flex min-h-72 flex-1 flex-col px-5 pb-4 2xl:min-h-0"
              >
                <BarChart
                  days={overview.data.days}
                  metric={metric}
                  money={money}
                  period={period}
                />
              </div>
            </>
          )}
        </Card>

        <ReviewsCard merchantId={merchantId} styles={SMALL} />

        {overview.data ? (
          <TeamCard
            team={overview.data.team}
            showRevenue={showRevenue}
            money={money}
            styles={`max-h-[32rem] 2xl:max-h-none ${WIDE}`}
          />
        ) : (
          <Card styles={`h-80 2xl:h-auto ${WIDE}`}>
            <CardHeader title="Team" />
            {overview.isError ? (
              <CardError error={overview.error} />
            ) : (
              <LoadingRows />
            )}
          </Card>
        )}

        <TimeOffCard merchantId={merchantId} styles={SMALL} />
      </div>
    </div>
  );
}
