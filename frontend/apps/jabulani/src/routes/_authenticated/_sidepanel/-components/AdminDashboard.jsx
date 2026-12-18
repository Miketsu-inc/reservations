import {
  ArrowDownRight01Icon,
  ArrowUpRight01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, Icon, Toggle, ToggleGroup } from "@reservations/components";
import { useState } from "react";

// TODO: fake data for layout review, replace with real queries
const TODAY = new Date(2026, 11, 15);

// weekly rhythm of a salon, Sunday closed
const DAY_WEIGHTS = [0, 0.55, 0.7, 0.75, 0.85, 1, 0.95];

function fakeDays(period) {
  return Array.from({ length: period }, (_, i) => {
    const date = new Date(TODAY);
    date.setDate(TODAY.getDate() - (period - 1 - i));
    const weight = DAY_WEIGHTS[date.getDay()];
    const wobble = ((i * 7) % 5) - 2;
    const open = weight > 0;
    return {
      date,
      open,
      bookings: open ? Math.round(weight * 24 + wobble) : 0,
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

// `good` tells whether a rise is good news, so the change is coloured by meaning
const METRICS = [
  {
    key: "bookings",
    label: "Bookings",
    unit: "bookings",
    good: "up",
    totals: { 7: ["118", "+9%", "up"], 30: ["486", "+6%", "up"] },
  },
  {
    key: "hours",
    label: "Hours booked",
    unit: "% of working hours",
    good: "up",
    percent: true,
    totals: { 7: ["74%", "+4 pts", "up"], 30: ["71%", "+2 pts", "up"] },
  },
  {
    key: "cancellations",
    label: "Cancellations",
    unit: "cancellations",
    good: "down",
    totals: { 7: ["6", "−2", "down"], 30: ["29", "+3", "up"] },
  },
  {
    key: "noShows",
    label: "No-shows",
    unit: "no-shows",
    good: "down",
    totals: { 7: ["2", "0", null], 30: ["9", "−4", "down"] },
  },
  {
    key: "newCustomers",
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
    role: "Owner",
    today: 4,
    bookings: 24,
    work: 32,
    booked: 82,
    noShows: 0,
  },
  {
    name: "Bence Horváth",
    role: "Admin",
    today: 6,
    bookings: 27,
    work: 40,
    booked: 88,
    noShows: 1,
  },
  {
    name: "Lili Nagy",
    role: "Staff",
    today: 5,
    bookings: 22,
    work: 36,
    booked: 79,
    noShows: 0,
  },
  {
    name: "Anna Varga",
    role: "Staff",
    today: 3,
    bookings: 19,
    work: 36,
    booked: 64,
    noShows: 1,
  },
  {
    name: "Márk Tóth",
    role: "Staff",
    today: 0,
    bookings: 14,
    work: 30,
    booked: 51,
    noShows: 0,
    away: "Off today",
  },
  {
    name: "Zsófia Kertész",
    role: "Staff",
    today: 4,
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

const initials = (name) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("");

const format = (date, options) => date.toLocaleDateString("en-GB", options);

export default function AdminDashboard() {
  const [period, setPeriod] = useState(7);
  const [metricKey, setMetricKey] = useState("bookings");
  const metric = METRICS.find((m) => m.key === metricKey);

  return (
    <div className="flex w-full flex-col gap-4 p-4 lg:min-h-[680px] lg:flex-1">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-fg-muted text-sm">
            {format(TODAY, { weekday: "long", day: "numeric", month: "long" })}
          </p>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
        </div>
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
        className="grid min-h-0 flex-1 grid-cols-1 gap-4
          xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]
          xl:grid-rows-[minmax(0,1fr)_auto]"
      >
        <Card styles="xl:min-h-0">
          <MetricTabs
            period={period}
            selected={metricKey}
            onSelect={setMetricKey}
          />
          <div className="flex min-h-0 flex-1 flex-col p-5">
            <BarChart days={fakeDays(period)} metric={metric} />
          </div>
        </Card>

        <Card styles="xl:min-h-0">
          <CardHeader title="Reviews" />
          <Reviews period={period} />
        </Card>

        <Card>
          <CardHeader
            title="Team"
            aside={`Last ${period} days, hours booked of working hours`}
          />
          <TeamTable period={period} />
        </Card>

        <Card>
          <CardHeader title="Time off" aside="Next 2 weeks" />
          <TimeOff />
        </Card>
      </div>
    </div>
  );
}

function Card({ styles = "", children }) {
  return (
    <section
      className={`bg-bg-raised border-border shadow-card flex flex-col
        overflow-hidden rounded-xl border ${styles}`}
    >
      {children}
    </section>
  );
}

function CardHeader({ title, aside }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 pt-4 pb-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      {aside && <p className="text-fg-muted truncate text-xs">{aside}</p>}
    </div>
  );
}

function Change({ value, trend, good }) {
  if (!trend) {
    return <span className="text-fg-muted text-xs">No change</span>;
  }
  const positive = trend === good;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5
        text-xs font-medium tabular-nums ${
          positive
            ? "bg-success-subtle text-fg-success"
            : "bg-danger-subtle text-fg-danger"
        }`}
    >
      <Icon
        icon={trend === "up" ? ArrowUpRight01Icon : ArrowDownRight01Icon}
        styles="size-3.5"
      />
      {value}
    </span>
  );
}

// the figures double as tabs that pick what the chart below shows
function MetricTabs({ period, selected, onSelect }) {
  return (
    <div
      role="tablist"
      aria-label="Metric"
      className="border-border grid shrink-0 grid-cols-2 border-b sm:grid-cols-3
        xl:grid-cols-5"
    >
      {METRICS.map((metric) => {
        const [value, change, trend] = metric.totals[period];
        const active = metric.key === selected;
        return (
          <button
            key={metric.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(metric.key)}
            className={`focus-visible:ring-primary-focus relative px-5 pt-4 pb-4
            text-left transition-colors focus-visible:ring-2
            focus-visible:outline-none focus-visible:ring-inset ${
              active ? "" : "hover:bg-hover"
            }`}
          >
            <span
              className={`block text-sm ${active ? "text-fg" : "text-fg-muted"}`}
            >
              {metric.label}
            </span>
            <span className="mt-1.5 flex items-center gap-2">
              <span
                className="text-2xl font-semibold tracking-tight tabular-nums"
              >
                {value}
              </span>
              <Change value={change} trend={trend} good={metric.good} />
            </span>
            <span
              className={`absolute inset-x-0 bottom-0 h-0.5 ${
                active ? "bg-primary" : "bg-transparent"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}

function BarChart({ days, metric }) {
  const [hovered, setHovered] = useState(null);
  const values = days.map((d) => d[metric.key]);
  const max = Math.max(...values, 1);
  const step = metric.percent ? 25 : max <= 5 ? 1 : max <= 20 ? 5 : 10;
  const ceiling = metric.percent ? 100 : Math.ceil(max / step) * step;
  const ticks = metric.percent
    ? [0, 25, 50, 75, 100]
    : Array.from({ length: ceiling / step + 1 }, (_, i) => i * step).filter(
        (tick, i, all) => all.length <= 5 || i % 2 === 0 || tick === ceiling
      );
  const open = days.filter((d) => d.open);
  const average =
    open.reduce((sum, d) => sum + d[metric.key], 0) / (open.length || 1);
  const labelEvery = days.length > 10 ? 7 : 1;
  const suffix = metric.percent ? "%" : "";

  return (
    <figure className="flex min-h-56 flex-1 flex-col">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <figcaption className="text-sm font-medium">
          {metric.label} per day
        </figcaption>
        <p className="text-fg-muted text-xs">
          <span
            className="border-fg-muted mr-1.5 inline-block w-4 border-t
              border-dashed align-middle"
          />
          Daily average {Math.round(average * 10) / 10}
          {suffix}, open days
        </p>
      </div>

      <div className="relative flex min-h-0 flex-1">
        {ticks.map((tick) => (
          <div
            key={tick}
            className={`pointer-events-none absolute inset-x-0 border-t ${
              tick ? "border-border-subtle" : "border-border"
            }`}
            style={{ bottom: `${(tick / ceiling) * 100}%` }}
          >
            <span
              className="text-fg-muted bg-bg-raised absolute right-0
                -translate-y-1/2 pl-1 text-xs tabular-nums"
            >
              {tick ? `${tick}${suffix}` : ""}
            </span>
          </div>
        ))}

        <div
          className="border-fg-muted pointer-events-none absolute right-10
            left-0 z-1 border-t border-dashed opacity-60"
          style={{ bottom: `${(average / ceiling) * 100}%` }}
        />

        <div
          className="relative flex flex-1 items-end gap-1 pr-10"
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
                {day.open ? (
                  <div
                    className={`w-full max-w-11 rounded-t-md transition-opacity
                      ${hovered === i ? "bg-primary-hover" : "bg-primary"}
                      ${hovered !== null && hovered !== i ? "opacity-50" : ""}`}
                    style={{
                      height: `${Math.max((value / ceiling) * 100, value ? 1 : 0.6)}%`,
                    }}
                  />
                ) : (
                  <div className="bg-border h-1 w-full max-w-11 rounded-t" />
                )}
                {hovered === i && (
                  <div
                    className="bg-bg-overlay shadow-overlay border-border
                      pointer-events-none absolute bottom-full left-1/2 z-10
                      mb-2 -translate-x-1/2 rounded-lg border px-3 py-2 text-xs
                      whitespace-nowrap"
                  >
                    <p className="text-fg-muted">
                      {format(day.date, {
                        weekday: "long",
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold tabular-nums">
                      {day.open
                        ? `${value}${suffix} ${metric.percent ? "booked" : metric.unit}`
                        : "Closed"}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-fg-muted mt-2 flex gap-1 pr-10 text-xs">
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
    <span className="flex" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg
          key={n}
          viewBox="0 0 20 20"
          className={`${size}
          ${n <= Math.round(rating) ? "fill-warning" : "fill-bg-inactive"}`}
          aria-hidden="true"
        >
          <path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z" />
        </svg>
      ))}
    </span>
  );
}

function Reviews({ period }) {
  const most = Math.max(...RATINGS.split);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-border flex items-center gap-6 border-b px-5 pb-5">
        <div className="shrink-0">
          <p className="text-4xl font-semibold tracking-tight tabular-nums">
            {RATINGS.average.toFixed(1)}
          </p>
          <Stars rating={RATINGS.average} size="size-4" />
          <p className="text-fg-muted mt-1.5 text-xs">
            {RATINGS.total} reviews, {RATINGS.recent[period]} new
          </p>
        </div>
        <ul className="flex-1 space-y-1">
          {RATINGS.split.map((count, i) => (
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
        className="divide-border-subtle min-h-0 flex-1 divide-y overflow-y-auto
          px-5"
      >
        {REVIEWS.map((review) => (
          <li key={review.name} className="py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="truncate text-sm font-medium">{review.name}</p>
              <Stars rating={review.rating} size="size-3" />
            </div>
            <p className="text-fg-muted mt-1 line-clamp-2 text-sm">
              {review.text}
            </p>
            <p className="text-fg-muted mt-1 text-xs">
              With {review.with}, {review.ago}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TeamTable({ period }) {
  const weeks = period / 7;
  return (
    <div className="overflow-x-auto px-5 pb-2">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-fg-muted border-border border-b text-left text-xs">
            <th className="pb-2 font-normal">Member</th>
            <th className="pb-2 text-right font-normal">Today</th>
            <th className="pb-2 text-right font-normal">Bookings</th>
            <th className="w-[38%] pb-2 pl-10 font-normal">Hours booked</th>
            <th className="pb-2 text-right font-normal">No-shows</th>
          </tr>
        </thead>
        <tbody className="divide-border-subtle divide-y">
          {TEAM.map((member) => {
            const work = Math.round(member.work * weeks);
            const booked = Math.round((work * member.booked) / 100);
            return (
              <tr key={member.name}>
                <td className="py-2">
                  <div className="flex items-center gap-3">
                    <Avatar
                      initials={initials(member.name)}
                      styles="size-8! text-xs!"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{member.name}</p>
                      <p
                        className={`text-xs
                        ${member.away ? "text-fg-warning" : "text-fg-muted"}`}
                      >
                        {member.away ?? member.role}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="py-2 text-right tabular-nums">
                  {member.away ? (
                    <span className="text-fg-muted">–</span>
                  ) : (
                    member.today
                  )}
                </td>
                <td className="py-2 text-right tabular-nums">
                  {Math.round(member.bookings * weeks)}
                </td>
                <td className="py-2 pl-10">
                  <div className="flex items-center gap-3">
                    <div
                      className="bg-bg-sunken h-2 flex-1 overflow-hidden
                        rounded-full"
                      title={`${booked} of ${work} working hours booked`}
                    >
                      <div
                        className="bg-primary h-full rounded-full"
                        style={{ width: `${member.booked}%` }}
                      />
                    </div>
                    <span className="w-24 text-right tabular-nums">
                      {booked}
                      <span className="text-fg-muted"> of {work} h</span>
                    </span>
                    <span
                      className="text-fg-muted w-9 text-right text-xs
                        tabular-nums"
                    >
                      {member.booked}%
                    </span>
                  </div>
                </td>
                <td className="py-2 text-right tabular-nums">
                  {member.noShows || <span className="text-fg-muted">0</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TimeOff() {
  return (
    <ul className="space-y-1 px-3 pb-3">
      {TIME_OFF.map((entry) => {
        const now = entry.start <= TODAY;
        const end = new Date(entry.start);
        end.setDate(end.getDate() + Math.ceil(entry.days) - 1);
        const length =
          entry.days < 1
            ? "Half day"
            : entry.days === 1
              ? "1 day"
              : `${entry.days} days, until ${format(end, { day: "numeric", month: "short" })}`;
        return (
          <li
            key={entry.name + entry.start.toISOString()}
            className="flex items-center gap-3 rounded-lg px-2 py-2"
          >
            <div
              className={`flex size-11 shrink-0 flex-col items-center
              justify-center rounded-lg leading-none ${
                now
                  ? "bg-warning-subtle text-fg-warning"
                  : "bg-bg-sunken text-fg"
              }`}
            >
              <span className="text-base font-semibold tabular-nums">
                {entry.start.getDate()}
              </span>
              <span className="mt-0.5 text-[10px]">
                {format(entry.start, { month: "short" })}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{entry.name}</p>
              <p className="text-fg-muted truncate text-xs">
                {entry.reason}, {length}
              </p>
            </div>
            {now && (
              <span
                className="bg-warning-subtle text-fg-warning rounded-md px-1.5
                  py-0.5 text-xs font-medium"
              >
                Away now
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
