import { ServerError } from "@reservations/components";
import { Link } from "@tanstack/react-router";

export function CardHeader({ title, action }) {
  return (
    <div
      className="border-border-subtle short:py-2.5 flex shrink-0 items-center
        justify-between gap-4 border-b px-5 py-3.5"
    >
      <h2 className="text-sm font-medium">{title}</h2>
      {action}
    </div>
  );
}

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
