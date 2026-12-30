import { TradeUpIcon } from "@hugeicons/core-free-icons";
import { Card, Icon } from "@reservations/components";
import { CatchBoundary } from "@tanstack/react-router";
import { Suspense, useEffect, useRef, useState } from "react";
import { CardError } from "./CardParts";
import { DayChart } from "./dashboardConfig";
import { GhostLine, Loading } from "./Placeholders";

const hoursBooked = (totals) =>
  totals.capacity_minutes > 0
    ? (totals.booked_minutes / totals.capacity_minutes) * 100
    : 0;

const compactNumber = new Intl.NumberFormat([], { notation: "compact" });

const count = (value) => `${value}`;
const percent = (value) => `${Math.round(value)}%`;
const counted = (one, many) => (value) =>
  `${value} ${value === 1 ? one : many}`;

const METRICS = [
  {
    key: "revenue",
    label: "Revenue",
    money: true,
    good: "up",
    change: "percent",
    empty: "No revenue",
    value: (totals) => totals.revenue ?? 0,
    format: (_, totals) => totals.formatted_revenue,
    tick: (value) => compactNumber.format(value),
  },
  {
    key: "bookings",
    label: "Bookings",
    good: "up",
    change: "percent",
    empty: "No bookings",
    value: (totals) => totals.bookings,
    format: count,
    tick: count,
    describe: counted("booking", "bookings"),
  },
  {
    key: "hours",
    label: "Hours booked",
    good: "up",
    change: "points",
    empty: "No hours booked",
    value: hoursBooked,
    format: percent,
    tick: percent,
    describe: (value) => `${percent(value)} booked`,
    scale: { step: 25, lines: 4 },
  },
  {
    key: "cancellations",
    label: "Cancellations",
    good: "down",
    change: "count",
    empty: "No cancellations",
    value: (totals) => totals.cancellations,
    format: count,
    tick: count,
    describe: counted("cancellation", "cancellations"),
  },
  {
    key: "noShows",
    label: "No-shows",
    good: "down",
    change: "count",
    empty: "No no-shows",
    value: (totals) => totals.no_shows,
    format: count,
    tick: count,
    describe: counted("no-show", "no-shows"),
  },
  {
    key: "newCustomers",
    label: "New customers",
    good: "up",
    change: "count",
    empty: "No new customers",
    value: (totals) => totals.new_customers,
    format: count,
    tick: count,
    describe: counted("new customer", "new customers"),
  },
];

export default function MetricsCard({ overview, period, showRevenue, styles }) {
  const metrics = showRevenue
    ? METRICS
    : METRICS.filter((metric) => !metric.money);
  const [metricKey, setMetricKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];

  return (
    <Card styles={`flex min-h-0 flex-col overflow-hidden p-0! ${styles}`}>
      {overview.isLoadingError ? (
        <CardError error={overview.error} />
      ) : overview.isLoading ? (
        <Loading styles="flex flex-col">
          <GhostTabs metrics={metrics} />
          <ChartArea>
            <GhostChart period={period} />
          </ChartArea>
        </Loading>
      ) : (
        <>
          <MetricTabs
            metrics={metrics}
            current={overview.data.current}
            previous={overview.data.previous}
            selected={metric.key}
            onSelect={setMetricKey}
          />
          <ChartArea>
            <CatchBoundary
              getResetKey={() => "chart"}
              errorComponent={CardError}
            >
              <Suspense
                fallback={
                  <Loading styles="flex flex-col">
                    <GhostChart period={period} />
                  </Loading>
                }
              >
                <DayChart days={overview.data.days} metric={metric} />
              </Suspense>
            </CatchBoundary>
          </ChartArea>
        </>
      )}
    </Card>
  );
}

function ChartArea({ children }) {
  return (
    <div className="flex min-h-72 flex-1 flex-col px-5 pb-4 2xl:min-h-0">
      {children}
    </div>
  );
}

function GhostTabs({ metrics }) {
  return (
    <div className="border-border-subtle flex shrink-0 overflow-hidden border-b">
      {metrics.map((metric) => (
        <div
          key={metric.key}
          className={`px-5 py-4
          ${metric.money ? "min-w-52 flex-[1.4]" : "min-w-36 flex-1"}`}
        >
          <span className="flex h-5 items-center">
            <GhostLine width="4.5rem" />
          </span>
          <span className="mt-1 flex h-8 items-center">
            <span className="bg-bg-sunken h-5 w-16 rounded-md" />
          </span>
        </div>
      ))}
    </div>
  );
}

// leaves room for the axes so the bars sit where the real ones will
function GhostChart({ period }) {
  return (
    <div
      className="border-border-subtle mr-8 mb-6 flex min-h-0 flex-1 items-end
        gap-1 border-b"
    >
      {Array.from({ length: period }, (_, i) => (
        <div key={i} className="flex h-full flex-1 items-end justify-center">
          <div
            className="bg-bg-sunken w-full max-w-10 rounded-t"
            style={{ height: `${35 + ((i * 37) % 45)}%` }}
          />
        </div>
      ))}
    </div>
  );
}

const signed = (value, label) => `${value > 0 ? "+" : "−"}${label}`;

function changeOf(metric, current, previous) {
  const now = metric.value(current);
  const before = metric.value(previous);
  if (now === 0 && before === 0) {
    return null;
  }

  const diff = now - before;
  let label;

  if (metric.change === "points") {
    const points = Math.round(diff);
    label = points && signed(points, `${Math.abs(points)} pts`);
  } else if (metric.change === "percent" && before > 0) {
    const change = Math.round((diff / before) * 100);
    label = change && signed(change, `${Math.abs(change)}%`);
  } else if (metric.money) {
    label =
      Math.round(diff) && signed(diff, compactNumber.format(Math.abs(diff)));
  } else {
    label = diff && signed(diff, `${Math.abs(diff)}`);
  }

  if (!label) {
    return { trend: null };
  }
  return { trend: diff > 0 ? "up" : "down", label };
}

function MetricTabs({ metrics, current, previous, selected, onSelect }) {
  const listRef = useRef(null);
  const [hasMore, setHasMore] = useState(false);

  const updateFade = () => {
    const list = listRef.current;
    if (list) {
      setHasMore(list.scrollWidth - list.clientWidth - list.scrollLeft > 1);
    }
  };

  useEffect(() => {
    updateFade();
    const observer = new ResizeObserver(updateFade);
    observer.observe(listRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label="Metric"
      onScroll={updateFade}
      className={`border-border-subtle flex shrink-0 scrollbar-none
        overflow-x-auto border-b ${
          hasMore
            ? "mask-[linear-gradient(to_right,black_calc(100%-4rem),transparent)]"
            : ""
        }`}
    >
      {metrics.map((metric) => {
        const value = metric.value(current);
        const active = metric.key === selected;
        return (
          <button
            key={metric.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(metric.key)}
            className={`focus-visible:ring-primary-focus relative cursor-pointer
            px-5 py-4 text-left transition-colors focus-visible:ring-2
            focus-visible:outline-none focus-visible:ring-inset
            ${metric.money ? "min-w-52 flex-[1.4]" : "min-w-36 flex-1"}
            ${active ? "" : "hover:bg-hover"}`}
          >
            <span
              className={`block truncate text-sm
              ${active ? "text-fg font-medium" : "text-fg-muted"}`}
            >
              {metric.label}
            </span>
            <span className="mt-1 flex items-baseline gap-2">
              <span
                className="text-2xl font-semibold tracking-tight
                  whitespace-nowrap tabular-nums"
              >
                {metric.format(value, current)}
              </span>
              <Change
                change={changeOf(metric, current, previous)}
                good={metric.good}
              />
            </span>
            {active && (
              <span className="bg-primary absolute inset-x-5 bottom-0 h-0.5" />
            )}
          </button>
        );
      })}
    </div>
  );
}

function Change({ change, good }) {
  if (!change || !change.trend) {
    return null;
  }
  const positive = change.trend === good;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium
        whitespace-nowrap tabular-nums
        ${positive ? "text-fg-success" : "text-fg-danger"}`}
    >
      <Icon
        icon={TradeUpIcon}
        styles={`size-4 ${change.trend === "down" ? "rotate-x-180" : ""}`}
      />
      {change.label}
    </span>
  );
}
