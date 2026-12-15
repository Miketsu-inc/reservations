import { Avatar, Toggle, ToggleGroup } from "@reservations/components";
import { useState } from "react";

// TODO: fake data for layout review, replace with real queries
const TODAY = new Date(2026, 11, 15);

// weekly rhythm of a salon, Sunday closed
const DAY_WEIGHTS = [0, 0.55, 0.7, 0.75, 0.85, 1, 0.95];

function fakeDays(period) {
  return Array.from({ length: period }, (_, i) => {
    const date = new Date(TODAY);
    date.setDate(TODAY.getDate() - (period - 1 - i));
    const wobble = ((i * 7) % 5) - 2;
    const value = Math.max(
      0,
      Math.round(
        DAY_WEIGHTS[date.getDay()] * 24 +
          (DAY_WEIGHTS[date.getDay()] ? wobble : 0)
      )
    );
    return { date, value };
  });
}

const FIGURES = {
  7: [
    { label: "Bookings", value: "118", change: "+9% on last week" },
    { label: "Hours booked", value: "74%", change: "+4 pts" },
    { label: "Cancellations", value: "6", change: "−2 on last week" },
    { label: "No-shows", value: "2", change: "Same as last week" },
    { label: "New customers", value: "17", change: "+5 on last week" },
  ],
  30: [
    { label: "Bookings", value: "486", change: "+6% on last month" },
    { label: "Hours booked", value: "71%", change: "+2 pts" },
    { label: "Cancellations", value: "29", change: "+3 on last month" },
    { label: "No-shows", value: "9", change: "−4 on last month" },
    { label: "New customers", value: "64", change: "+11 on last month" },
  ],
};

const TEAM = [
  {
    name: "Dóra Kiss",
    role: "Owner",
    today: 4,
    bookings: 24,
    booked: 82,
    noShows: 0,
  },
  {
    name: "Bence Horváth",
    role: "Admin",
    today: 6,
    bookings: 27,
    booked: 88,
    noShows: 1,
  },
  {
    name: "Lili Nagy",
    role: "Staff",
    today: 5,
    bookings: 22,
    booked: 79,
    noShows: 0,
  },
  {
    name: "Anna Varga",
    role: "Staff",
    today: 3,
    bookings: 19,
    booked: 64,
    noShows: 1,
  },
  {
    name: "Márk Tóth",
    role: "Staff",
    today: 0,
    bookings: 14,
    booked: 51,
    noShows: 0,
    away: "Off today",
  },
  {
    name: "Zsófia Kertész",
    role: "Staff",
    today: 4,
    bookings: 12,
    booked: 58,
    noShows: 0,
  },
];

const LATEST = [
  {
    customer: "Laura Fekete",
    service: "Full colour",
    with: "Lili",
    when: "Tomorrow 13:00",
    ago: "8 min",
  },
  {
    customer: "Ádám Pintér",
    service: "Men's cut",
    with: "Bence",
    when: "Thu 17:30",
    ago: "25 min",
  },
  {
    customer: "Réka Varga",
    service: "Blow-dry",
    with: "Lili",
    when: "Today 14:30",
    ago: "1 h",
  },
  {
    customer: "Gergő Fazekas",
    service: "Beard trim",
    with: "Márk",
    when: "Fri 10:00",
    ago: "2 h",
  },
  {
    customer: "Hanna Bíró",
    service: "Balayage",
    with: "Anna",
    when: "Sat 09:00",
    ago: "3 h",
  },
  {
    customer: "Emese Lukács",
    service: "Women's cut",
    with: "Zsófia",
    when: "Wed 11:15",
    ago: "5 h",
  },
  {
    customer: "Tamás Rácz",
    service: "Men's cut",
    with: "Bence",
    when: "Thu 16:00",
    ago: "Yesterday",
  },
];

const TIME_OFF = [
  { name: "Márk Tóth", dates: "15–16 Dec", reason: "Sick leave" },
  { name: "Anna Varga", dates: "22 Dec – 2 Jan", reason: "Holiday" },
  { name: "Lili Nagy", dates: "24 Dec", reason: "Training" },
  { name: "Bence Horváth", dates: "27 Dec, afternoon", reason: "Appointment" },
];

const initials = (name) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("");

export default function AdminDashboard() {
  const [period, setPeriod] = useState(7);

  return (
    <div
      className="flex w-full flex-col gap-4 px-4 pt-4 pb-4 lg:min-h-[680px]
        lg:flex-1"
    >
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
          <p className="text-fg-muted text-sm">
            Your team over the last {period} days
          </p>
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

      <dl
        className="border-border bg-border shadow-card grid shrink-0 grid-cols-2
          gap-px overflow-hidden rounded-xl border sm:grid-cols-3
          xl:grid-cols-5"
      >
        {FIGURES[period].map((figure) => (
          <div key={figure.label} className="bg-bg-raised px-5 py-4">
            <dt className="text-fg-muted text-sm">{figure.label}</dt>
            <dd
              className="mt-1 text-2xl font-semibold tracking-tight
                tabular-nums"
            >
              {figure.value}
            </dd>
            <dd className="text-fg-muted text-xs">{figure.change}</dd>
          </div>
        ))}
      </dl>

      <div
        className="border-border bg-border shadow-card grid min-h-0 flex-1
          grid-cols-1 gap-px overflow-hidden rounded-xl border
          xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]
          xl:grid-rows-[minmax(0,1fr)_auto]"
      >
        <Cell title="Bookings per day">
          <BookingsChart days={fakeDays(period)} />
        </Cell>
        <Cell title="Latest bookings">
          <LatestBookings />
        </Cell>
        <Cell title="Team">
          <TeamTable />
        </Cell>
        <Cell title="Time off">
          <TimeOff />
        </Cell>
      </div>
    </div>
  );
}

function Cell({ title, children }) {
  return (
    <section
      className="bg-bg-raised flex min-h-0 flex-col p-5 xl:overflow-y-auto"
    >
      <h2 className="mb-4 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function BookingsChart({ days }) {
  const [hovered, setHovered] = useState(null);
  const max = Math.max(...days.map((d) => d.value));
  const ceiling = Math.ceil(max / 10) * 10;
  const labelEvery = days.length > 10 ? 7 : 1;
  const format = (date, options) => date.toLocaleDateString("en-GB", options);

  return (
    <figure className="flex min-h-56 flex-1 flex-col">
      <div className="relative flex min-h-0 flex-1">
        {/* recessive grid: baseline, middle and top */}
        {[0, 0.5, 1].map((step) => (
          <div
            key={step}
            className="border-border-subtle pointer-events-none absolute
              inset-x-0 border-t"
            style={{ bottom: `${step * 100}%` }}
          >
            <span
              className="text-fg-muted absolute -top-2 right-0 text-xs
                tabular-nums"
            >
              {step ? Math.round(ceiling * step) : ""}
            </span>
          </div>
        ))}
        <div
          className="relative flex flex-1 items-end gap-0.5 pr-8"
          onMouseLeave={() => setHovered(null)}
        >
          {days.map((day, i) => (
            <div
              key={day.date.toISOString()}
              className="group relative flex h-full flex-1 items-end
                justify-center"
              onMouseEnter={() => setHovered(i)}
            >
              <div
                className={`w-full max-w-10 rounded-t ${
                  hovered === i ? "bg-primary-hover" : "bg-primary"
                }
                ${hovered !== null && hovered !== i ? "opacity-60" : ""}`}
                style={{ height: `${(day.value / ceiling) * 100}%` }}
              />
              {hovered === i && (
                <div
                  className="bg-bg-overlay shadow-overlay border-border
                    pointer-events-none absolute bottom-full left-1/2 z-10 mb-2
                    -translate-x-1/2 rounded-md border px-2.5 py-1.5 text-xs
                    whitespace-nowrap"
                >
                  <p className="text-fg-muted">
                    {format(day.date, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </p>
                  <p className="font-semibold tabular-nums">
                    {day.value ? `${day.value} bookings` : "Closed"}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="text-fg-muted mt-2 flex gap-0.5 pr-8 text-xs">
        {days.map((day, i) => (
          <span
            key={day.date.toISOString()}
            className="flex-1 overflow-visible text-center whitespace-nowrap"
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

function LatestBookings() {
  return (
    <ul className="divide-border-subtle divide-y text-sm">
      {LATEST.map((booking) => (
        <li
          key={booking.customer}
          className="flex items-center justify-between gap-4 py-2 first:pt-0"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">{booking.customer}</p>
            <p className="text-fg-muted truncate">
              {booking.service} with {booking.with}, {booking.when}
            </p>
          </div>
          <span className="text-fg-muted shrink-0 text-xs tabular-nums">
            {booking.ago}
          </span>
        </li>
      ))}
    </ul>
  );
}

function TeamTable() {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-fg-muted text-left text-xs">
          <th className="pb-2 font-normal">Member</th>
          <th className="pb-2 text-right font-normal">Today</th>
          <th className="pb-2 text-right font-normal">Bookings</th>
          <th className="w-2/5 pb-2 pl-8 font-normal">Hours booked</th>
          <th className="pb-2 text-right font-normal">No-shows</th>
        </tr>
      </thead>
      <tbody className="divide-border-subtle divide-y">
        {TEAM.map((member) => (
          <tr key={member.name}>
            <td className="py-2">
              <div className="flex items-center gap-2.5">
                <Avatar
                  initials={initials(member.name)}
                  styles="size-7! text-[11px]!"
                />
                <div className="min-w-0">
                  <p className="truncate font-medium">{member.name}</p>
                  <p className="text-fg-muted text-xs">
                    {member.away ?? member.role}
                  </p>
                </div>
              </div>
            </td>
            <td className="py-2 text-right tabular-nums">
              {member.away ? "–" : member.today}
            </td>
            <td className="py-2 text-right tabular-nums">{member.bookings}</td>
            <td className="py-2 pl-8">
              <div className="flex items-center gap-3">
                <div
                  className="bg-bg-sunken h-1.5 flex-1 overflow-hidden
                    rounded-full"
                >
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${member.booked}%` }}
                  />
                </div>
                <span className="w-9 text-right tabular-nums">
                  {member.booked}%
                </span>
              </div>
            </td>
            <td className="py-2 text-right tabular-nums">{member.noShows}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function TimeOff() {
  return (
    <ul className="divide-border-subtle divide-y text-sm">
      {TIME_OFF.map((entry) => (
        <li
          key={entry.name + entry.dates}
          className="flex items-center justify-between gap-4 py-2 first:pt-0"
        >
          <div className="min-w-0">
            <p className="truncate font-medium">{entry.name}</p>
            <p className="text-fg-muted truncate">{entry.reason}</p>
          </div>
          <span className="shrink-0 tabular-nums">{entry.dates}</span>
        </li>
      ))}
    </ul>
  );
}
