import {
  BeachIcon,
  ChartHistogramIcon,
  StarIcon,
  TradeUpIcon,
  UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, Icon, Toggle, ToggleGroup } from "@reservations/components";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

// TODO: fake data for layout review, replace with real queries
const TODAY = new Date(2026, 11, 15);

// weekly rhythm of a salon, Sunday closed
const DAY_WEIGHTS = [0, 0.55, 0.7, 0.75, 0.85, 1, 0.95];

function fakeDays(period, empty) {
  return Array.from({ length: period }, (_, i) => {
    const date = new Date(TODAY);
    date.setDate(TODAY.getDate() - (period - 1 - i));
    const weight = DAY_WEIGHTS[date.getDay()];
    const wobble = ((i * 7) % 5) - 2;
    const open = weight > 0 && !empty;
    return {
      date,
      open,
      bookings: open ? Math.round(weight * 24 + wobble) : 0,
      revenue: open ? Math.round(weight * 24 + wobble) * 9800 : 0,
      hours: open ? Math.round(42 + weight * 36 + wobble * 2) : 0,
      cancellations: open
        ? Math.max(0, Math.round(weight * 1.6 + (i % 3) - 1))
        : 0,
      noShows: open && (i * 5) % 7 === 0 ? 1 : 0,
      newCustomers: open
        ? Math.max(0, Math.round(weight * 4 + (i % 3) - 1))
        : 0,
    };
  });
}

const money = (value) =>
  new Intl.NumberFormat("hu-HU", {
    style: "currency",
    currency: "HUF",
    maximumFractionDigits: 0,
  }).format(value);

// axis labels only need the magnitude
const compactMoney = (value) =>
  value >= 1000000
    ? `${Math.round(value / 100000) / 10}M`
    : `${Math.round(value / 1000)}k`;

// `good` tells whether a rise is good news, so the change is coloured by meaning
const METRICS = [
  {
    key: "revenue",
    empty: "No revenue",
    label: "Revenue",
    unit: "revenue",
    good: "up",
    money: true,
    totals: {
      7: [money(1156400), "+12%", "up"],
      30: [money(4702800), "+7%", "up"],
    },
  },
  {
    key: "bookings",
    empty: "No bookings",
    label: "Bookings",
    unit: "bookings",
    good: "up",
    totals: { 7: ["118", "+9%", "up"], 30: ["486", "+6%", "up"] },
  },
  {
    key: "hours",
    empty: "No hours booked",
    label: "Hours booked",
    unit: "% of working hours",
    good: "up",
    percent: true,
    totals: { 7: ["74%", "+4 pts", "up"], 30: ["71%", "+2 pts", "up"] },
  },
  {
    key: "cancellations",
    empty: "No cancellations",
    label: "Cancellations",
    unit: "cancellations",
    good: "down",
    totals: { 7: ["6", "−2", "down"], 30: ["29", "+3", "up"] },
  },
  {
    key: "noShows",
    empty: "No no-shows",
    label: "No-shows",
    unit: "no-shows",
    good: "down",
    totals: { 7: ["2", "0", null], 30: ["9", "−4", "down"] },
  },
  {
    key: "newCustomers",
    empty: "No new customers",
    label: "New customers",
    unit: "new customers",
    good: "up",
    totals: { 7: ["17", "+5", "up"], 30: ["64", "+11", "up"] },
  },
];

// weekly working hours per member, booked hours scale with the period
const TEAM = [
  {
    name: "Dóra Kiss",
    revenue: 248000,
    role: "Owner",
    bookings: 24,
    work: 32,
    booked: 82,
    noShows: 0,
  },
  {
    name: "Bence Horváth",
    revenue: 262500,
    role: "Admin",
    bookings: 27,
    work: 40,
    booked: 88,
    noShows: 1,
  },
  {
    name: "Lili Nagy",
    revenue: 231000,
    role: "Staff",
    bookings: 22,
    work: 36,
    booked: 79,
    noShows: 0,
  },
  {
    name: "Anna Varga",
    revenue: 214800,
    role: "Staff",
    bookings: 19,
    work: 36,
    booked: 64,
    noShows: 1,
  },
  {
    name: "Márk Tóth",
    revenue: 112600,
    role: "Staff",
    bookings: 14,
    work: 30,
    booked: 51,
    noShows: 0,
    away: "Off today",
  },
  {
    name: "Zsófia Kertész",
    revenue: 87500,
    role: "Staff",
    bookings: 12,
    work: 24,
    booked: 58,
    noShows: 0,
  },
];

const RATINGS = {
  average: 4.8,
  total: 126,
  recent: { 7: 14, 30: 52 },
  split: [98, 19, 5, 3, 1],
};

const REVIEWS = [
  {
    name: "Laura Fekete",
    rating: 5,
    text: "Lili listened to exactly what I wanted and the colour came out even better than the photo I brought.",
    with: "Lili",
    ago: "2 h ago",
  },
  {
    name: "Ádám Pintér",
    rating: 5,
    text: "Quick, friendly and on time. Booking online took a minute.",
    with: "Bence",
    ago: "Yesterday",
  },
  {
    name: "Hanna Bíró",
    rating: 4,
    text: "Lovely balayage, I only had to wait about ten minutes past my slot.",
    with: "Anna",
    ago: "2 days ago",
  },
  {
    name: "Gergő Fazekas",
    rating: 3,
    text: "Good trim but the reminder email came after I had already left home.",
    with: "Márk",
    ago: "3 days ago",
  },
];

const TIME_OFF = [
  {
    name: "Márk Tóth",
    start: new Date(2026, 11, 15),
    days: 2,
    reason: "Sick leave",
  },
  {
    name: "Lili Nagy",
    start: new Date(2026, 11, 19),
    days: 1,
    reason: "Training",
  },
  {
    name: "Anna Varga",
    start: new Date(2026, 11, 22),
    days: 9,
    reason: "Holiday",
  },
  {
    name: "Bence Horváth",
    start: new Date(2026, 11, 27),
    days: 0.5,
    reason: "Appointment",
  },
];

const EXTRA_NAMES = [
  "Petra Szabó",
  "Dániel Molnár",
  "Eszter Balogh",
  "Kristóf Papp",
  "Nóra Farkas",
  "Bálint Takács",
  "Vivien Juhász",
  "Levente Mészáros",
];

// TODO: remove with the fake data, `?demo=empty` and `?demo=full` preview
// a brand new business and a busy one
function fakeData() {
  const demo = new URLSearchParams(window.location.search).get("demo");

  if (demo === "empty") {
    return {
      empty: true,
      team: [{ ...TEAM[0], bookings: 0, revenue: 0, booked: 0, noShows: 0 }],
      ratings: { average: 0, total: 0, recent: { 7: 0, 30: 0 }, split: [] },
      reviews: [],
      timeOff: [],
    };
  }

  if (demo === "full") {
    const extra = EXTRA_NAMES.map((name, i) => ({
      name,
      role: "Staff",
      revenue: 60000 + i * 17000,
      bookings: 8 + i * 2,
      work: 20 + (i % 3) * 8,
      booked: 35 + i * 7,
      noShows: i % 4 === 0 ? 1 : 0,
    }));
    const reviews = [1, 2, 3].flatMap((round) =>
      REVIEWS.map((review) => ({ ...review, name: `${review.name} ${round}` }))
    );
    const timeOff = [...TIME_OFF, ...TIME_OFF, ...TIME_OFF].map((entry, i) => {
      const start = new Date(entry.start);
      start.setDate(start.getDate() + (i > 3 ? i : 0));
      return { ...entry, start };
    });
    return {
      empty: false,
      team: [...TEAM, ...extra],
      ratings: RATINGS,
      reviews,
      timeOff,
    };
  }

  return {
    empty: false,
    team: TEAM,
    ratings: RATINGS,
    reviews: REVIEWS,
    timeOff: TIME_OFF,
  };
}

const initials = (name) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

const format = (date, options) => date.toLocaleDateString("en-GB", options);

// owners and admins share this page, revenue is shown to owners only
export default function OverviewDashboard({ showRevenue = false }) {
  const [period, setPeriod] = useState(7);
  const metrics = showRevenue ? METRICS : METRICS.filter((m) => !m.money);
  const [metricKey, setMetricKey] = useState(metrics[0].key);
  const metric = metrics.find((m) => m.key === metricKey);
  const data = fakeData();

  return (
    <div className="flex w-full flex-col gap-4 p-4 xl:min-h-[680px] xl:flex-1">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-lg font-semibold tracking-tight">Overview</h1>
        <ToggleGroup
          styles="text-sm"
          variant="segmented"
          value={period}
          onValueChange={setPeriod}
        >
          <Toggle value={7}>7 days</Toggle>
          <Toggle value={30}>30 days</Toggle>
        </ToggleGroup>
      </header>

      <div
        className="grid grid-cols-1 gap-4 md:grid-flow-row-dense md:grid-cols-2
          xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]
          xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)]
          2xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]"
      >
        <Card styles="md:col-span-2 xl:col-span-1">
          <MetricTabs
            metrics={metrics}
            period={period}
            empty={data.empty}
            selected={metricKey}
            onSelect={setMetricKey}
          />
          <div className="flex min-h-72 flex-1 flex-col px-5 pb-4 xl:min-h-0">
            <BarChart
              days={fakeDays(period, data.empty)}
              metric={metric}
              period={period}
            />
          </div>
        </Card>

        <Card styles="max-xl:h-[28rem]">
          <CardHeader title="Reviews" />
          <Reviews
            period={period}
            ratings={data.ratings}
            reviews={data.reviews}
          />
        </Card>

        <Card styles="max-xl:max-h-[32rem] md:col-span-2 xl:col-span-1">
          <CardHeader title="Team" />
          <Team period={period} team={data.team} showRevenue={showRevenue} />
        </Card>

        <Card styles="max-xl:h-[28rem]">
          <CardHeader title="Time off" />
          <TimeOff entries={data.timeOff} />
        </Card>
      </div>
    </div>
  );
}

function Card({ styles = "", children }) {
  return (
    <section
      className={`bg-bg-raised border-border shadow-card flex min-h-0 flex-col
        overflow-hidden rounded-xl border ${styles}`}
    >
      {children}
    </section>
  );
}

function CardHeader({ title }) {
  return (
    <h2
      className="border-border-subtle shrink-0 border-b px-5 py-3.5 text-sm
        font-medium"
    >
      {title}
    </h2>
  );
}

// the tinted strip that labels columns or groups, edge to edge in the card
function StripHeader({ styles = "", children }) {
  return (
    <div
      className={`bg-bg border-border-subtle text-fg-muted sticky top-0 z-1
        border-b px-5 py-2 text-xs ${styles}`}
    >
      {children}
    </div>
  );
}

const SECONDARY_LINK = `bg-bg-input text-fg border-border-strong shadow-card
  hover:bg-hover focus-visible:outline-primary inline-flex items-center
  rounded-lg border px-3 py-1.5 text-sm font-medium focus-visible:outline-2
  focus-visible:outline-offset-2`;

// empty cards show a faint preview of the content that will fill them, with
// the message on a soft clearing in the middle
function EmptyState({ icon, title, text, action, preview }) {
  return (
    <div
      className="relative flex flex-1 flex-col items-center justify-center
        overflow-hidden px-6 py-10 text-center"
    >
      {preview && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0
            mask-[linear-gradient(to_bottom,black,transparent_90%)]"
        >
          {preview}
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0
          bg-[radial-gradient(closest-side,var(--color-bg-raised)_60%,transparent)]"
      />
      <span
        className="bg-bg-raised border-border shadow-card relative mb-5 flex
          size-12 items-center justify-center rounded-xl border"
      >
        <Icon icon={icon} styles="text-fg-primary size-5" />
      </span>
      <p className="relative text-sm font-medium">{title}</p>
      <p className="text-fg-muted relative mt-1 max-w-72 text-sm text-balance">
        {text}
      </p>
      {action && (
        <Link to={action.to} className={`${SECONDARY_LINK} relative mt-4`}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

function GhostLine({ width, styles = "" }) {
  return (
    <span
      className={`bg-bg-sunken block h-2 rounded-full ${styles}`}
      style={{ width }}
    />
  );
}

const GHOST_ROWS = [0, 1, 2, 3, 4, 5];

function GhostMemberRows({ columns, showRevenue }) {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className={`${columns} border-border-subtle border-b px-5 py-3.5`}
    >
      <div className="flex items-center gap-3">
        <span
          className="border-border-strong size-8 shrink-0 rounded-full border
            border-dashed"
        />
        <div className="space-y-1.5">
          <GhostLine width={`${6 + (row % 3)}rem`} />
          <GhostLine width="3rem" />
        </div>
      </div>
      <GhostLine width="1.5rem" styles="ml-auto hidden md:block" />
      <GhostLine width="1rem" styles="ml-auto hidden md:block" />
      {showRevenue && (
        <GhostLine width="4rem" styles="ml-auto hidden md:block" />
      )}
      <GhostLine width={`${40 + ((row * 17) % 45)}%`} />
    </div>
  ));
}

function GhostListRows() {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className="border-border-subtle flex items-center gap-3 border-b px-5
        py-3.5"
    >
      <span className="bg-bg-sunken size-8 shrink-0 rounded-full" />
      <div className="flex-1 space-y-1.5">
        <GhostLine width={`${35 + ((row * 13) % 30)}%`} />
        <GhostLine width="20%" />
      </div>
      <div className="flex flex-col items-end space-y-1.5">
        <GhostLine width="4rem" />
        <GhostLine width="2.5rem" />
      </div>
    </div>
  ));
}

function GhostReviewRows() {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className="border-border-subtle space-y-2 border-b px-5 py-4"
    >
      <div className="flex items-center justify-between">
        <GhostLine width={`${5 + (row % 3)}rem`} />
        <Stars rating={0} size="size-3" />
      </div>
      <GhostLine width="90%" />
      <GhostLine width={`${50 + ((row * 11) % 30)}%`} />
    </div>
  ));
}

function Change({ value, trend, good }) {
  if (!trend) {
    return (
      <span className="text-fg-muted text-xs whitespace-nowrap">No change</span>
    );
  }
  const positive = trend === good;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium
        whitespace-nowrap tabular-nums
        ${positive ? "text-fg-success" : "text-fg-danger"}`}
    >
      <Icon
        icon={TradeUpIcon}
        styles={`size-4 ${trend === "down" ? "rotate-x-180" : ""}`}
      />
      {value}
    </span>
  );
}

// the figures double as tabs that pick what the chart below shows, on
// narrow screens the row scrolls sideways instead of wrapping
function MetricTabs({ metrics, period, empty, selected, onSelect }) {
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
        const [value, change, trend] = empty
          ? [metric.money ? money(0) : metric.percent ? "0%" : "0", "", null]
          : metric.totals[period];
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
                {value}
              </span>
              {!empty && (
                <Change value={change} trend={trend} good={metric.good} />
              )}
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

function BarChart({ days, metric, period }) {
  const [hovered, setHovered] = useState(null);
  const values = days.map((d) => d[metric.key]);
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
        ? `${Math.round(value)}%`
        : Math.round(value * 10) / 10;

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
                {metric.money ? compactMoney(tick) : show(tick)}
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
                  <div
                    className="bg-bg-sunken w-full max-w-10 rounded-t"
                    style={{
                      height: `${DAY_WEIGHTS[day.date.getDay()] * (60 + (i % 3) * 6)}%`,
                    }}
                  />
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
          {days.map((day, i) => {
            const value = day[metric.key];
            return (
              <div
                key={day.date.toISOString()}
                className="relative flex h-full flex-1 items-end justify-center"
                onMouseEnter={() => setHovered(i)}
              >
                {day.open && value > 0 && (
                  <div
                    className={`w-full max-w-10 rounded-t transition-opacity
                    ${hovered === i ? "bg-primary-hover" : "bg-primary"}
                    ${hovered !== null && hovered !== i ? "opacity-50" : ""}`}
                    style={{
                      height: `${Math.max((value / domain) * 100, 1)}%`,
                    }}
                  />
                )}
                {hovered === i && !isEmpty && (
                  <div
                    className="bg-bg-overlay shadow-overlay border-border
                      pointer-events-none absolute bottom-full left-1/2 z-10
                      mb-2 -translate-x-1/2 rounded-lg border px-3 py-2 text-xs
                      whitespace-nowrap"
                  >
                    <p className="text-fg-muted">
                      {format(day.date, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">
                      {!day.open
                        ? "Closed"
                        : metric.money
                          ? show(value)
                          : `${show(value)} ${metric.percent ? "booked" : metric.unit}`}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-fg-muted mt-2 flex gap-1 pr-12 text-xs">
        {days.map((day, i) => (
          <span
            key={day.date.toISOString()}
            className="flex-1 text-center whitespace-nowrap"
          >
            {(days.length - 1 - i) % labelEvery === 0
              ? format(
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

function Stars({ rating, size = "size-3.5" }) {
  return (
    <span className="flex gap-px" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          viewBox="0 0 20 20"
          className={`${size}
          ${n <= Math.round(rating) ? "fill-warning" : "fill-bg-inactive"}`}
          aria-hidden="true"
        >
          <path
            d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5
              7.7l5.9-.8z"
          />
        </svg>
      ))}
    </span>
  );
}

function Reviews({ period, ratings, reviews }) {
  if (ratings.total === 0) {
    return (
      <EmptyState
        preview={<GhostReviewRows />}
        icon={StarIcon}
        title="No reviews yet"
        text="Customers can rate their visit after the appointment. Their ratings and comments land here."
      />
    );
  }

  const most = Math.max(...ratings.split);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="border-border-subtle flex shrink-0 items-center gap-6
          border-b px-5 py-4"
      >
        <div className="shrink-0">
          <p
            className="text-3xl leading-none font-semibold tracking-tight
              tabular-nums"
          >
            {ratings.average.toFixed(1)}
          </p>
          <div className="mt-2">
            <Stars rating={ratings.average} />
          </div>
          <p className="text-fg-muted mt-1.5 text-xs whitespace-nowrap">
            {ratings.total} reviews, {ratings.recent[period]} new
          </p>
        </div>
        <ul className="flex-1 space-y-1">
          {ratings.split.map((count, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span className="text-fg-muted w-2 tabular-nums">{5 - i}</span>
              <div
                className="bg-bg-sunken h-1.5 flex-1 overflow-hidden
                  rounded-full"
              >
                <div
                  className="bg-warning h-full rounded-full"
                  style={{ width: `${(count / most) * 100}%` }}
                />
              </div>
              <span className="text-fg-muted w-6 text-right tabular-nums">
                {count}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <ul
        className="divide-border-subtle min-h-0 flex-1 divide-y overflow-y-auto"
      >
        {reviews.map((review) => (
          <li key={review.name} className="px-5 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-sm font-medium">{review.name}</p>
              <Stars rating={review.rating} size="size-3" />
            </div>
            <p className="text-fg-muted mt-1 line-clamp-2 text-sm">
              {review.text}
            </p>
            <p className="text-fg-muted mt-1.5 text-xs">
              With {review.with}, {review.ago}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MemberAvatar({ name, away }) {
  return (
    <span className="relative shrink-0">
      <Avatar initials={initials(name)} styles="size-8! text-xs!" />
      {away && (
        <span
          className="bg-warning ring-bg-raised absolute -right-0.5 -bottom-0.5
            size-2.5 rounded-full ring-2"
        />
      )}
    </span>
  );
}

// one column template shared by the header and the rows keeps them aligned,
// on small screens only the member and hours booked stay
const TEAM_COLUMNS = {
  base: `grid grid-cols-[minmax(0,1fr)_9rem] items-center gap-x-6
    md:grid-cols-[minmax(0,1.1fr)_4.5rem_4.5rem_minmax(0,1.6fr)]`,
  revenue: `grid grid-cols-[minmax(0,1fr)_9rem] items-center gap-x-6
    md:grid-cols-[minmax(0,1.1fr)_4.5rem_4.5rem_7rem_minmax(0,1.6fr)]`,
};

function Team({ period, team, showRevenue }) {
  const weeks = period / 7;
  const columns = showRevenue ? TEAM_COLUMNS.revenue : TEAM_COLUMNS.base;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <StripHeader styles={columns}>
        <span>Member</span>
        <span className="hidden text-right md:block">Bookings</span>
        <span className="hidden text-right md:block">No-shows</span>
        {showRevenue && (
          <span className="hidden text-right md:block">Revenue</span>
        )}
        <span>Hours booked</span>
      </StripHeader>
      <ul className="divide-border-subtle divide-y">
        {team.map((member) => {
          const work = Math.round(member.work * weeks);
          const booked = Math.round((work * member.booked) / 100);
          return (
            <li key={member.name} className={`${columns} px-5 py-2.5 text-sm`}>
              <div className="flex min-w-0 items-center gap-3">
                <MemberAvatar name={member.name} away={member.away} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{member.name}</p>
                  <p className="text-fg-muted truncate text-xs">
                    {member.away ?? member.role}
                  </p>
                </div>
              </div>
              <span className="hidden text-right tabular-nums md:block">
                {Math.round(member.bookings * weeks)}
              </span>
              <span
                className={`hidden text-right tabular-nums md:block
                ${member.noShows ? "" : "text-fg-muted"}`}
              >
                {member.noShows}
              </span>
              {showRevenue && (
                <span className="hidden text-right tabular-nums md:block">
                  {money(member.revenue * weeks)}
                </span>
              )}
              <div
                className="flex items-center gap-4"
                title={`${booked} of ${work} working hours booked`}
              >
                <div
                  className="bg-bg-sunken h-1.5 flex-1 overflow-hidden
                    rounded-full"
                >
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${member.booked}%` }}
                  />
                </div>
                <span className="shrink-0 text-right tabular-nums md:w-20">
                  {booked}
                  <span className="text-fg-muted"> / {work} h</span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {team.length === 1 && (
        <div className="border-border-subtle flex flex-1 border-t">
          <EmptyState
            preview={
              <GhostMemberRows columns={columns} showRevenue={showRevenue} />
            }
            icon={UserAdd01Icon}
            title="Invite your team"
            text="Add members to compare bookings and hours booked across everyone."
            action={{ to: "/team/invitations", label: "Invite members" }}
          />
        </div>
      )}
    </div>
  );
}

const short = (date) => format(date, { day: "numeric", month: "short" });

function TimeOff({ entries }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        preview={<GhostListRows />}
        icon={BeachIcon}
        title="No time off planned"
        text="Holidays and sick days blocked in the calendar show up here."
        action={{ to: "/calendar", label: "Open calendar" }}
      />
    );
  }

  const groups = [
    { title: "Away now", entries: entries.filter((e) => e.start <= TODAY) },
    { title: "Coming up", entries: entries.filter((e) => e.start > TODAY) },
  ].filter((group) => group.entries.length > 0);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {groups.map((group) => (
        <section key={group.title}>
          <StripHeader>{group.title}</StripHeader>
          <ul className="divide-border-subtle divide-y">
            {group.entries.map((entry, i) => {
              const away = entry.start <= TODAY;
              const end = new Date(entry.start);
              end.setDate(end.getDate() + Math.ceil(entry.days) - 1);
              const dates = away
                ? `Until ${short(end)}`
                : entry.days > 1
                  ? `${entry.start.getDate()} – ${short(end)}`
                  : short(entry.start);
              const length =
                entry.days < 1
                  ? "Half day"
                  : entry.days === 1
                    ? "1 day"
                    : `${entry.days} days`;
              return (
                <li
                  key={`${entry.name}-${i}`}
                  className="flex items-center gap-3 px-5 py-2.5"
                >
                  <MemberAvatar name={entry.name} away={away} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entry.name}</p>
                    <p className="text-fg-muted truncate text-xs">
                      {entry.reason}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm tabular-nums">{dates}</p>
                    <p className="text-fg-muted text-xs">{length}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
