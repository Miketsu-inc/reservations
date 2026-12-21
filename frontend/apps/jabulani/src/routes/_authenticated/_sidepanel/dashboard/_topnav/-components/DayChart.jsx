import { ChartHistogramIcon } from "@hugeicons/core-free-icons";
import { dateStringToLocalDate } from "@reservations/lib";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  useIsTooltipActive,
  XAxis,
  YAxis,
} from "recharts";
import EmptyState from "./EmptyState";

const NICE_STEPS = [1, 2, 2.5, 5, 10];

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

const GHOST_WEEK = [0.6, 0.55, 0.7, 0.75, 0.85, 1, 0.95];

const X_AXIS_HEIGHT = 24;
const LABEL_HALF_WIDTH = 20;

const formatTick = (tick, metric) => (tick === 0 ? "" : metric.tick(tick));

function ChartTooltip({ active, payload, metric }) {
  const day = payload?.[0]?.payload;
  if (!active || !day) {
    return null;
  }

  const value = (metric.describe ?? metric.format)(day.value, day.totals);

  return (
    <div
      className="bg-bg-overlay shadow-overlay border-border rounded-lg border
        px-3 py-2 text-xs whitespace-nowrap"
    >
      <p className="text-fg-muted">
        {day.date.toLocaleDateString([], {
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
      className="absolute inset-x-0 top-0 z-1"
      style={{ bottom: X_AXIS_HEIGHT }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-end gap-1
          mask-[linear-gradient(to_top,black,transparent_85%)] opacity-50"
      >
        {days.map((day, i) => (
          <div
            key={day.label}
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
          text="Fills in as customers book."
        />
      </div>
    </div>
  );
}

// centered labels on the outer bars would be cut off on narrow charts
function DayTick({ x, y, width, payload }) {
  let anchor = "middle";
  let labelX = x;
  if (x < LABEL_HALF_WIDTH) {
    anchor = "start";
    labelX = 0;
  } else if (x > width - LABEL_HALF_WIDTH) {
    anchor = "end";
    labelX = width;
  }

  return (
    <text
      x={labelX}
      y={y}
      dy="0.71em"
      textAnchor={anchor}
      fill="var(--fg-muted)"
      fontSize={12}
    >
      {payload.value}
    </text>
  );
}

// the other bars fade while one is hovered
function DayBar(props) {
  const hovering = useIsTooltipActive();
  return (
    <Rectangle
      {...props}
      fill="var(--primary)"
      fillOpacity={hovering ? 0.5 : 1}
    />
  );
}

export default function DayChart({ days: apiDays, metric, period }) {
  const labelEvery = apiDays.length > 10 ? 7 : 1;
  const days = apiDays.map((day) => {
    const date = dateStringToLocalDate(day.date);
    return {
      date,
      label: date.toLocaleDateString(
        [],
        labelEvery === 1
          ? { weekday: "short" }
          : { day: "numeric", month: "short" }
      ),
      open: day.open,
      value: metric.value(day),
      totals: day,
    };
  });
  const values = days.map((day) => day.value);
  const { step, lines } = chartScale(Math.max(...values), metric);
  const isEmpty = values.every((value) => value === 0);
  const ticks = isEmpty
    ? [0]
    : Array.from({ length: lines + 1 }, (_, i) => i * step);

  const dayTicks = days
    .filter((_, i) => (days.length - 1 - i) % labelEvery === 0)
    .map((day) => day.label);

  return (
    <figure className="relative flex min-h-0 flex-1 flex-col">
      <figcaption className="sr-only">{metric.label} per day</figcaption>
      {isEmpty && <EmptyChart days={days} metric={metric} period={period} />}
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 100, height: 100 }}
      >
        <BarChart
          data={days}
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
          barCategoryGap={4}
        >
          <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
          <XAxis
            dataKey="label"
            ticks={dayTicks}
            interval={0}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tick={DayTick}
            height={X_AXIS_HEIGHT}
          />
          <YAxis
            orientation="right"
            width="auto"
            hide={isEmpty}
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
              content={<ChartTooltip metric={metric} />}
            />
          )}
          <Bar
            dataKey="value"
            maxBarSize={40}
            radius={[4, 4, 0, 0]}
            minPointSize={(value) => (value > 0 ? 2 : 0)}
            animationDuration={300}
            shape={DayBar}
            activeBar={<Rectangle fill="var(--primary-hover)" />}
          />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}
