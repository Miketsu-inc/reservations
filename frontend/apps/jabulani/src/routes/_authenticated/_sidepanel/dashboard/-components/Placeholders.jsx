export function GhostLine({ width, styles = "" }) {
  return (
    <span
      className={`bg-bg-sunken block h-2 rounded-full ${styles}`}
      style={{ width }}
    />
  );
}

export const GHOST_ROWS = [0, 1, 2, 3, 4, 5];

export function Loading({ styles = "", children }) {
  return (
    <div
      aria-busy="true"
      className={`min-h-0 flex-1 animate-pulse overflow-hidden ${styles}`}
    >
      {children}
    </div>
  );
}
