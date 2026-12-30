export function GhostLine({ width, styles = "" }) {
  return (
    <span
      className={`bg-bg-sunken block h-2 rounded-full ${styles}`}
      style={{ width }}
    />
  );
}

export function Loading({ styles = "", children }) {
  return (
    // the delay keeps placeholders that are replaced right away invisible
    <div
      aria-busy="true"
      className="flex min-h-0 flex-1 flex-col transition-opacity delay-150
        duration-300 starting:opacity-0"
    >
      <div className={`min-h-0 flex-1 animate-pulse overflow-hidden ${styles}`}>
        {children}
      </div>
    </div>
  );
}
