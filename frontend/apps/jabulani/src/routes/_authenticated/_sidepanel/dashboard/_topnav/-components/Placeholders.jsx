export function GhostLine({ width, styles = "" }) {
  return (
    <span
      className={`bg-bg-sunken block h-2 rounded-full ${styles}`}
      style={{ width }}
    />
  );
}

export const GHOST_ROWS = [0, 1, 2, 3, 4, 5];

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
