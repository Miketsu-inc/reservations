import { ServerError } from "@reservations/components";

export function CardHeader({ title }) {
  return (
    <div className="border-border-subtle shrink-0 border-b px-5 py-3.5">
      <h2 className="text-sm font-medium">{title}</h2>
    </div>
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
