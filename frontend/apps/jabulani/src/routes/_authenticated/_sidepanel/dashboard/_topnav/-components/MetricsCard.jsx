import { ChartHistogramIcon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import {
  Bar,
  CartesianGrid,
  BarChart as RechartsBarChart,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dateStringToLocalDate } from "@reservations/lib";
import {
  Card,
  CardError,
  Change,
  compactMoney,
  EmptyState,
  formatDate,
  LoadingRows,
} from "./ui";

const hoursBooked = (totals) =>
  totals.capacity_minutes > 0
    ? (totals.booked_minutes / totals.capacity_minutes) * 100
    : 0;

const count = (value) => `${value}`;
const percent = (value) => `${Math.round(value)}%`;
const counted = (one, many) => (value) =>
  `${value} ${value === 1 ? one : many}`;

// `good` tells whether a rise is good news, so changes are coloured by meaning.
// `change` picks how a change reads: a percentage, percentage points or a count.
// `format` writes the headline, `tick` the axis and `describe` the tooltip
const METRICS = [
  {
    key: "revenue",
    label: "Revenue",
    money: true,
    good: "up",
    change: "percent",
    empty: "No revenue",
    value: (totals) => totals.revenue ?? 0,
    format: (value, money) => money(value),
    tick: compactMoney,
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
    // a share always runs from 0 to 100%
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

export default function MetricsCard({
  overview,
  period,
  showRevenue,
  money,
  styles,
}) {
  const metrics = showRevenue
    ? METRICS
    : METRICS.filter((metric) => !metric.money);
  const [metricKey, setMetricKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];

  return (
    <Card styles={styles}>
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
          <div className="flex min-h-72 flex-1 flex-col px-5 pb-4 2xl:min-h-0">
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
    label = Math.round(diff) && signed(diff, compactMoney(Math.abs(diff)));
  } else {
    label = diff && signed(diff, `${Math.abs(diff)}`);
  }

  if (!label) {
    return { trend: null };
  }
  return { trend: diff > 0 ? "up" : "down", label };
}

function MetricTabs({ metrics, current, previous, money, selected, onSelect }) {
  const listRef = useRef(null);
  const [hasMore, setHasMore] = useState(false);

  // fade the right edge while more tabs are hidden past it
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
      className={`border-border-subtle flex shrink-0 [scrollbar-width:none]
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
            className={`focus-visible:ring-primary-focus relative flex-1 px-5
            py-4 text-left transition-colors focus-visible:ring-2
            focus-visible:outline-none focus-visible:ring-inset
            ${metric.money ? "min-w-52 flex-[1.4]" : "min-w-36"}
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
                {metric.format(value, money)}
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

const NICE_STEPS = [1, 2, 2.5, 5, 10];

// gridlines sit on round steps, at most five of them, and the plot keeps one
// more empty step above the top line so every gap is the same height
function chartScale(max, metric) {
  if (metric.scale) {
    return metric.scale;
  }
  const target = max > 0 ? max : metric.money ? 100000 : 10;
  const magnitude = 10 ** Math.floor(Math.log10(target / 5));
  for (const multiplier of NICE_STEPS) {
    const step = multiplier * magnitude;
    const lines = Math.ceil(target / step);
    if ((metric.money || Number.isInteger(step)) && lines <= 5) {
      return { step, lines: Math.max(lines, 2) };
    }
  }
  return { step: 10 * magnitude, lines: 2 };
}

// stand-in bar heights for an empty chart, shaped like a usual week
const GHOST_WEEK = [0.6, 0.55, 0.7, 0.75, 0.85, 1, 0.95];

// room for the value labels on the right and the day labels below
const Y_AXIS_WIDTH = 48;
const X_AXIS_HEIGHT = 24;

// the baseline needs no label
const formatTick = (tick, metric) => (tick === 0 ? "" : metric.tick(tick));

function ChartTooltip({ active, payload, metric, money }) {
  const day = payload?.[0]?.payload;
  if (!active || !day) {
    return null;
  }

  const value = (metric.describe ?? metric.format)(day.value, money);

  return (
    <div
      className="bg-bg-overlay shadow-overlay border-border rounded-lg border
        px-3 py-2 text-xs whitespace-nowrap"
    >
      <p className="text-fg-muted">
        {formatDate(day.date, {
          weekday: "short",
          day: "numeric",
          month: "short",
        })}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">
        {!day.open && day.value === 0 ? "Closed" : value}
      </p>
    </div>
  );
}

function EmptyChart({ days, metric, period }) {
  return (
    <div
      className="absolute inset-0 z-1"
      style={{ right: Y_AXIS_WIDTH, bottom: X_AXIS_HEIGHT }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-end gap-1
          mask-[linear-gradient(to_top,black,transparent_85%)]"
      >
        {days.map((day, i) => (
          <div
            key={day.key}
            className="flex h-full flex-1 items-end justify-center"
          >
            {day.open && (
              <div
                className="bg-bg-sunken w-full max-w-10 rounded-t"
                style={{
                  height: `${GHOST_WEEK[day.date.getDay()] * (60 + (i % 3) * 6)}%`,
                }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex">
        <EmptyState
          icon={ChartHistogramIcon}
          title={`${metric.empty} in the last ${period} days`}
          text="The chart fills in day by day as customers book."
          action={{ to: "/calendar", label: "Open calendar" }}
        />
      </div>
    </div>
  );
}

function BarChart({ days: apiDays, metric, money, period }) {
  const [hovered, setHovered] = useState(null);
  const days = apiDays.map((day) => ({
    key: day.date,
    date: dateStringToLocalDate(day.date),
    open: day.open,
    value: metric.value(day),
  }));
  const values = days.map((day) => day.value);
  const { step, lines } = chartScale(Math.max(...values), metric);
  const isEmpty = values.every((value) => value === 0);
  // an empty chart keeps only the baseline, so the stand-in bars stay quiet
  const ticks = isEmpty
    ? [0]
    : Array.from({ length: lines + 1 }, (_, i) => i * step);

  // a week names every day, a month marks every seventh back from today
  const labelEvery = days.length > 10 ? 7 : 1;
  const dayTicks = days
    .filter((_, i) => (days.length - 1 - i) % labelEvery === 0)
    .map((day) => day.key);
  const dayLabel = (key) =>
    formatDate(
      dateStringToLocalDate(key),
      labelEvery === 1
        ? { weekday: "short" }
        : { day: "numeric", month: "short" }
    );

  return (
    <figure className="relative flex min-h-0 flex-1 flex-col">
      <figcaption className="sr-only">{metric.label} per day</figcaption>
      {isEmpty && <EmptyChart days={days} metric={metric} period={period} />}
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 100, height: 100 }}
      >
        <RechartsBarChart
          data={days}
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          barCategoryGap={4}
          onMouseMove={(state) =>
            setHovered(
              state?.activeTooltipIndex != null
                ? Number(state.activeTooltipIndex)
                : null
            )
          }
          onMouseLeave={() => setHovered(null)}
        >
          <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
          <XAxis
            dataKey="key"
            ticks={dayTicks}
            interval={0}
            tickFormatter={dayLabel}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tick={{ fill: "var(--fg-muted)", fontSize: 12 }}
            height={X_AXIS_HEIGHT}
          />
          <YAxis
            orientation="right"
            width={Y_AXIS_WIDTH}
            // one empty step above the top line keeps every gap the same
            domain={[0, step * (lines + 1)]}
            ticks={ticks}
            interval={0}
            tickFormatter={(tick) => formatTick(tick, metric)}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--fg-muted)", fontSize: 12 }}
            allowDataOverflow
          />
          {!isEmpty && (
            <Tooltip
              cursor={false}
              isAnimationActive={false}
              content={<ChartTooltip metric={metric} money={money} />}
            />
          )}
          <Bar
            dataKey="value"
            maxBarSize={40}
            radius={[4, 4, 0, 0]}
            minPointSize={(value) => (value > 0 ? 2 : 0)}
            animationDuration={300}
            shape={(props) => (
              <Rectangle
                {...props}
                fill={
                  hovered === props.index
                    ? "var(--primary-hover)"
                    : "var(--primary)"
                }
                fillOpacity={
                  hovered !== null && hovered !== props.index ? 0.5 : 1
                }
              />
            )}
          />
        </RechartsBarChart>
      </ResponsiveContainer>
    </figure>
  );
}
