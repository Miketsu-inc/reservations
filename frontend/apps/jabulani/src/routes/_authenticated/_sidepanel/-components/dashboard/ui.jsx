import { TradeUpIcon } from "@hugeicons/core-free-icons";
import { Avatar, Icon, ServerError } from "@reservations/components";
import { Link } from "@tanstack/react-router";

export const formatDate = (date, options) =>
  date.toLocaleDateString("en-GB", options);

export const shortDate = (date) =>
  formatDate(date, { day: "numeric", month: "short" });

// "2026-12-15" from the API is a local calendar day, not a UTC midnight
export function parseDay(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

// forints read naturally only in Hungarian formatting ("12 000 Ft"), other
// currencies follow the browser with their short symbol ("$120")
export function moneyFormatter(currency) {
  const formatter = new Intl.NumberFormat(
    currency === "HUF" ? "hu-HU" : undefined,
    {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
    }
  );
  return (value) => formatter.format(value);
}

// axis labels only need the magnitude
export const compactMoney = (value) =>
  value >= 1000000
    ? `${Math.round(value / 100000) / 10}M`
    : value >= 1000
      ? `${Math.round(value / 100) / 10}k`
      : `${Math.round(value)}`;

export const fullName = (person) =>
  [person.first_name, person.last_name].filter(Boolean).join(" ");

const initials = (name) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

export function Card({ styles = "", children }) {
  return (
    <section
      className={`bg-bg-raised border-border shadow-card flex min-h-0 flex-col
        overflow-hidden rounded-xl border ${styles}`}
    >
      {children}
    </section>
  );
}

export function CardHeader({ title, action }) {
  return (
    <div
      className="border-border-subtle flex shrink-0 items-center justify-between
        gap-4 border-b px-5 py-3.5"
    >
      <h2 className="text-sm font-medium">{title}</h2>
      {action}
    </div>
  );
}

// a quiet link in a card header, e.g. to the page with everything
export function HeaderLink({ to, search, children }) {
  return (
    <Link
      to={to}
      search={search}
      className="text-fg-muted hover:text-fg text-xs font-medium
        whitespace-nowrap transition-colors"
    >
      {children}
    </Link>
  );
}

export function CardError({ error }) {
  return (
    <div className="flex flex-1 items-center justify-center p-5">
      <ServerError error={error?.message} />
    </div>
  );
}

// the tinted strip that labels columns or groups, edge to edge in the card
export function StripHeader({ styles = "", children }) {
  return (
    <div
      className={`bg-bg border-border-subtle text-fg-muted sticky top-0 z-1
        border-b px-5 py-2 text-xs ${styles}`}
    >
      {children}
    </div>
  );
}

export const SECONDARY_LINK = `bg-bg-input text-fg border-border-strong
  shadow-card hover:bg-hover focus-visible:outline-primary inline-flex
  items-center rounded-lg border px-3 py-1.5 text-sm font-medium
  focus-visible:outline-2 focus-visible:outline-offset-2`;

// empty cards show a faint preview of the content that will fill them, with
// the message on a soft clearing in the middle
export function EmptyState({ icon, title, text, action, preview }) {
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
        <Link
          to={action.to}
          search={action.search}
          className={`${SECONDARY_LINK} relative mt-4`}
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function GhostLine({ width, styles = "" }) {
  return (
    <span
      className={`bg-bg-sunken block h-2 rounded-full ${styles}`}
      style={{ width }}
    />
  );
}

export const GHOST_ROWS = [0, 1, 2, 3, 4, 5];

// stand-in rows for a person list, while it loads or when it is empty
export function GhostListRows() {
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

// a card body that is still loading keeps its shape with faint rows
export function LoadingRows() {
  return (
    <div
      aria-busy="true"
      className="min-h-0 flex-1 animate-pulse overflow-hidden"
    >
      <GhostListRows />
    </div>
  );
}

export function Star({ filled = true, size = "size-3.5" }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={`${size} ${filled ? "fill-warning" : "fill-bg-inactive"}`}
      aria-hidden="true"
    >
      <path
        d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5
          7.7l5.9-.8z"
      />
    </svg>
  );
}

export function Stars({ rating, size = "size-3.5" }) {
  return (
    <span className="flex gap-px" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= Math.round(rating)} size={size} />
      ))}
    </span>
  );
}

export function MemberAvatar({ name, away }) {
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

export function Change({ change, good }) {
  if (!change) {
    return null;
  }
  if (!change.trend) {
    return (
      <span className="text-fg-muted text-xs whitespace-nowrap">No change</span>
    );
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
