import { ChartHistogramIcon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import { Change, compactMoney, EmptyState, formatDate, parseDay } from "./ui";

const hoursBooked = (totals) =>
  totals.capacity_minutes > 0
    ? (totals.booked_minutes / totals.capacity_minutes) * 100
    : 0;

// `good` tells whether a rise is good news, so changes are coloured by meaning.
// `change` picks how a change reads: a percentage, percentage points or a count
const METRICS = [
  {
    key: "revenue",
    label: "Revenue",
    money: true,
    good: "up",
    change: "percent",
    empty: "No revenue",
    value: (totals) => totals.revenue ?? 0,
  },
  {
    key: "bookings",
    label: "Bookings",
    unit: ["booking", "bookings"],
    good: "up",
    change: "percent",
    empty: "No bookings",
    value: (totals) => totals.bookings,
  },
  {
    key: "hours",
    label: "Hours booked",
    percent: true,
    good: "up",
    change: "points",
    empty: "No hours booked",
    value: hoursBooked,
  },
  {
    key: "cancellations",
    label: "Cancellations",
    unit: ["cancellation", "cancellations"],
    good: "down",
    change: "count",
    empty: "No cancellations",
    value: (totals) => totals.cancellations,
  },
  {
    key: "noShows",
    label: "No-shows",
    unit: ["no-show", "no-shows"],
    good: "down",
    change: "count",
    empty: "No no-shows",
    value: (totals) => totals.no_shows,
  },
  {
    key: "newCustomers",
    label: "New customers",
    unit: ["new customer", "new customers"],
    good: "up",
    change: "count",
    empty: "No new customers",
    value: (totals) => totals.new_customers,
  },
];

export function metricsFor(showRevenue) {
  return showRevenue ? METRICS : METRICS.filter((metric) => !metric.money);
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
    const percent = Math.round((diff / before) * 100);
    label = percent && signed(percent, `${Math.abs(percent)}%`);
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

export function MetricTabs({
  metrics,
  current,
  previous,
  money,
  selected,
  onSelect,
}) {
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
                {metric.money
                  ? money(value)
                  : metric.percent
                    ? `${Math.round(value)}%`
                    : value}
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
  if (metric.percent) {
    return { step: 25, lines: 4 };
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

export function BarChart({ days: apiDays, metric, money, period }) {
  const [hovered, setHovered] = useState(null);
  const days = apiDays.map((day) => ({
    date: parseDay(day.date),
    open: day.open,
    value: metric.value(day),
  }));
  const values = days.map((day) => day.value);
  const { step, lines } = chartScale(Math.max(...values), metric);
  const domain = step * (lines + 1);
  const labelEvery = days.length > 10 ? 7 : 1;
  const isEmpty = values.every((value) => value === 0);
  // an empty chart keeps only the baseline, so the stand-in bars stay quiet
  const ticks = isEmpty
    ? [0]
    : Array.from({ length: lines + 1 }, (_, i) => i * step);

  const show = (value) =>
    metric.money
      ? money(value)
      : metric.percent
        ? `${Math.round(value)}% booked`
        : `${value} ${metric.unit[value === 1 ? 0 : 1]}`;

  return (
    <figure className="flex min-h-0 flex-1 flex-col">
      <figcaption className="sr-only">{metric.label} per day</figcaption>
      <div className="relative flex min-h-0 flex-1">
        {ticks.map((tick) => (
          <div
            key={tick}
            className={`pointer-events-none absolute inset-x-0 border-t ${
              tick ? "border-border-subtle" : "border-border"
            }`}
            style={{ bottom: `${(tick / domain) * 100}%` }}
          >
            {tick > 0 && (
              <span
                className="text-fg-muted absolute right-0 bottom-1 text-xs
                  tabular-nums"
              >
                {metric.money
                  ? compactMoney(tick)
                  : metric.percent
                    ? `${tick}%`
                    : tick}
              </span>
            )}
          </div>
        ))}

        {isEmpty && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-end
                gap-1 mask-[linear-gradient(to_top,black,transparent_85%)]
                pr-12"
            >
              {days.map((day, i) => (
                <div
                  key={day.date.toISOString()}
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
            <div className="absolute inset-0 z-1 flex pr-12">
              <EmptyState
                icon={ChartHistogramIcon}
                title={`${metric.empty} in the last ${period} days`}
                text="The chart fills in day by day as customers book."
                action={{ to: "/calendar", label: "Open calendar" }}
              />
            </div>
          </>
        )}

        <div
          className="relative flex flex-1 items-end gap-1 pr-12"
          onMouseLeave={() => setHovered(null)}
        >
          {days.map((day, i) => (
            <div
              key={day.date.toISOString()}
              className="relative flex h-full flex-1 items-end justify-center"
              onMouseEnter={() => setHovered(i)}
            >
              {day.value > 0 && (
                <div
                  className={`w-full max-w-10 rounded-t transition-opacity
                  ${hovered === i ? "bg-primary-hover" : "bg-primary"}
                  ${hovered !== null && hovered !== i ? "opacity-50" : ""}`}
                  style={{
                    height: `${Math.min(Math.max((day.value / domain) * 100, 1), 100)}%`,
                  }}
                />
              )}
              {hovered === i && !isEmpty && (
                <div
                  className="bg-bg-overlay shadow-overlay border-border
                    pointer-events-none absolute bottom-full left-1/2 z-10 mb-2
                    -translate-x-1/2 rounded-lg border px-3 py-2 text-xs
                    whitespace-nowrap"
                >
                  <p className="text-fg-muted">
                    {formatDate(day.date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums">
                    {!day.open && day.value === 0 ? "Closed" : show(day.value)}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="text-fg-muted mt-2 flex gap-1 pr-12 text-xs">
        {days.map((day, i) => (
          <span
            key={day.date.toISOString()}
            className="flex-1 text-center whitespace-nowrap"
          >
            {(days.length - 1 - i) % labelEvery === 0
              ? formatDate(
                  day.date,
                  labelEvery === 1
                    ? { weekday: "short" }
                    : { day: "numeric", month: "short" }
                )
              : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
