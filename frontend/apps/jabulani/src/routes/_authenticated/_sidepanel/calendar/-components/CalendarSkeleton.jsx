import { useWindowSize } from "@reservations/lib";
import { useLocation } from "@tanstack/react-router";
import { timeGridDayCounts } from "./calendarViews";

const DAY_CARD_COUNTS = [2, 1, 2, 1, 2];

function AgendaCardSkeleton() {
  return (
    <div
      className="border-border bg-bg-raised shadow-card relative flex flex-col
        gap-0.5 overflow-hidden rounded-xl border py-3 pr-4 pl-5"
    >
      <div className="bg-bg-inactive absolute inset-y-0 left-0 w-1.5" />
      <div className="flex h-6 items-center justify-between">
        <div className="bg-bg-inactive h-4 w-28 rounded" />
        <div className="bg-bg-inactive h-5 w-14 rounded-md" />
      </div>
      <div className="flex h-5 items-center">
        <div className="bg-bg-inactive h-3.5 w-32 rounded" />
      </div>
      <div className="flex h-6 items-center">
        <div className="bg-bg-inactive h-3.5 w-24 rounded" />
      </div>
    </div>
  );
}

export function AgendaListSkeleton({ isDelayed = false }) {
  return (
    <div
      className={
        isDelayed
          ? "transition-opacity delay-200 duration-200 starting:opacity-0"
          : ""
      }
    >
      <div className="flex animate-pulse flex-col gap-3">
        {DAY_CARD_COUNTS.map((cardCount, day) => (
          <div key={day}>
            <div className="flex h-10 items-center gap-2 pb-1">
              <div className="bg-bg-inactive h-5 w-6 rounded" />
              <div className="bg-bg-inactive h-4 w-24 rounded" />
            </div>
            <div className="flex flex-col gap-2">
              {Array.from({ length: cardCount }, (_, card) => (
                <AgendaCardSkeleton key={card} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// The number of team members isn't known while loading, so their columns are
// left out.
export function TimeGridSkeleton({ dayCount, hasTeamRow, hideDays = false }) {
  const columnCount = hasTeamRow ? 1 : dayCount;

  return (
    <div
      className="border-border bg-bg-raised flex h-full flex-col overflow-hidden
        rounded-lg border"
    >
      {hasTeamRow && (
        <div className="border-border flex h-18.25 shrink-0 border-b">
          <div className="border-border w-15.5 shrink-0 border-r" />
        </div>
      )}
      <div
        className="divide-border border-border flex h-12.25 shrink-0 divide-x
          border-b"
      >
        <div className="w-15.5 shrink-0" />
        {Array.from({ length: columnCount }, (_, column) => (
          <div
            key={column}
            className="flex min-w-0 flex-1 items-center justify-center"
          >
            {!hasTeamRow && !hideDays && (
              <div
                className="bg-bg-inactive h-4 w-12 max-w-3/4 animate-pulse
                  rounded"
              />
            )}
          </div>
        ))}
      </div>
      <div
        className="divide-border border-border-strong flex h-10.5 shrink-0
          divide-x border-b"
      >
        <div className="w-15.5 shrink-0" />
        {Array.from({ length: columnCount }, (_, column) => (
          <div key={column} className="min-w-0 flex-1" />
        ))}
      </div>
      <div className="divide-border flex min-h-0 flex-1 divide-x">
        <div className="w-15.5 shrink-0" />
        {Array.from({ length: columnCount }, (_, column) => (
          <div
            key={column}
            className="min-w-0 flex-1
              bg-[repeating-linear-gradient(to_bottom,transparent_0_65px,var(--border)_65px_66px)]"
          />
        ))}
      </div>
    </div>
  );
}

function AgendaToolbarSkeleton() {
  return (
    <div
      className="bg-bg-raised shadow-card relative z-10 -mx-4 -mt-4 mb-2 flex
        shrink-0 flex-col gap-2 rounded-b-2xl border-b px-4 pt-4 pb-2"
    >
      <div className="flex h-10.5 animate-pulse items-center justify-between">
        <div className="bg-bg-inactive h-6 w-36 rounded" />
        <div className="bg-bg-inactive h-10 w-23 rounded-lg" />
      </div>
      <div className="flex animate-pulse justify-between">
        {Array.from({ length: 7 }, (_, day) => (
          <div
            key={day}
            className="flex w-9 flex-col items-center gap-1 rounded-lg py-1"
          >
            <div className="flex h-4 items-center">
              <div className="bg-bg-inactive h-3 w-3 rounded" />
            </div>
            <div className="flex size-9 items-center justify-center">
              <div className="bg-bg-inactive size-6 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CalendarToolbarSkeleton() {
  return (
    <div className="flex shrink-0 animate-pulse items-center gap-4 pb-3">
      <div className="bg-bg-inactive h-9.5 w-36.75 rounded-lg" />
      <div className="bg-bg-inactive h-7 w-56 rounded" />
      <div className="ml-auto flex items-center gap-2">
        <div className="bg-bg-inactive h-9.5 w-55.5 rounded-lg" />
        <div className="bg-bg-inactive h-9.5 w-22 rounded-lg" />
      </div>
    </div>
  );
}

export default function CalendarSkeleton() {
  const { isWindowSmall } = useWindowSize();
  const view = useLocation({ select: ({ search }) => search.view });
  const dayCount = timeGridDayCounts[view] ?? timeGridDayCounts.week;

  return (
    <div
      role="status"
      aria-label="Loading calendar"
      className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pt-4
        max-lg:-mb-(--bottom-nav-space)"
    >
      {isWindowSmall ? <AgendaToolbarSkeleton /> : <CalendarToolbarSkeleton />}
      <div className="min-h-0 flex-1 overflow-hidden">
        {isWindowSmall ? (
          <AgendaListSkeleton />
        ) : (
          <TimeGridSkeleton
            dayCount={dayCount}
            hasTeamRow={dayCount < timeGridDayCounts.week}
          />
        )}
      </div>
    </div>
  );
}
