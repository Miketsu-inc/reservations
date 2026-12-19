import { Toggle, ToggleGroup } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import DueBackCard from "./dashboard/DueBackCard";
import { BarChart, MetricTabs, metricsFor } from "./dashboard/MetricsCard";
import ReviewsCard from "./dashboard/ReviewsCard";
import SetupChecklist from "./dashboard/SetupChecklist";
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

// The cards stack on phones, pair up on tablets and fill exactly one screen
// from 2xl up. Dense flow lets the small cards share a row below 2xl.
const GRID = `grid grid-cols-1 gap-4 md:grid-flow-row-dense md:grid-cols-2
  lg:grid-cols-6 2xl:min-h-0 2xl:flex-1
  2xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_minmax(0,24rem)]
  2xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]`;
const WIDE = "md:col-span-2 lg:col-span-6 2xl:col-span-1";
// short lists shrink to fit below 2xl, empty states keep enough room
const SMALL = `min-h-80 max-h-[26rem] lg:col-span-2 2xl:col-span-1
  2xl:min-h-0 2xl:max-h-none`;

// owners and admins share this page, the API leaves revenue out for admins
export default function OverviewDashboard() {
  const { merchantId, can } = useAuth();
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
        <h1 className="text-lg font-semibold tracking-tight">Overview</h1>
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

      <SetupChecklist merchantId={merchantId} />

      <div className={GRID}>
        <Card styles="md:col-span-2 lg:col-span-6 2xl:col-span-2">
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

        <ReviewsCard
          merchantId={merchantId}
          counts={overview.data?.reviews}
          styles={SMALL}
        />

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

        <DueBackCard merchantId={merchantId} styles={SMALL} />

        <TimeOffCard
          merchantId={merchantId}
          styles={`${SMALL} md:col-span-2`}
        />
      </div>
    </div>
  );
}
