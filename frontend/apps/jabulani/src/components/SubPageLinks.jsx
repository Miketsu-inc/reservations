import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { Link } from "@tanstack/react-router";

export function SubPageLink({ to, icon, label, count, highlightCount }) {
  return (
    <Link
      to={to}
      className="bg-bg-input text-fg border-border-strong shadow-card
        hover:bg-hover flex shrink-0 items-center gap-2 rounded-lg border p-2
        text-sm font-medium md:py-2 md:pr-2.5 md:pl-3"
    >
      <Icon icon={icon} styles="size-5 md:size-4" />
      <span className="sr-only md:not-sr-only">{label}</span>
      {count > 0 && (
        <span
          className={`min-w-5 rounded-full px-1.5 text-center text-xs
          font-semibold tabular-nums ${
            highlightCount
              ? "bg-warning-subtle text-fg-warning"
              : "bg-bg-sunken text-fg-muted"
          }`}
        >
          {count}
        </span>
      )}
    </Link>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link
      to={to}
      className="text-fg-primary flex w-fit items-center gap-1 pb-1 text-sm
        font-medium hover:underline"
    >
      <Icon icon={ArrowLeft01Icon} styles="size-4" />
      {children}
    </Link>
  );
}
