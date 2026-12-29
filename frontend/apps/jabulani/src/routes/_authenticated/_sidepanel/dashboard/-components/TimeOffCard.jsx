import { BeachIcon } from "@hugeicons/core-free-icons";
import { Card } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { dateStringToLocalDate, toAvatar } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";
import { CardError, CardHeader, StripHeader } from "./CardParts";
import EmptyState from "./EmptyState";
import MemberAvatar from "./MemberAvatar";
import { GHOST_ROWS, REFRESH_INTERVAL } from "./dashboardConfig";
import { GhostLine, Loading } from "./Placeholders";

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function GhostTimeOffRows() {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className="border-border-subtle flex items-center gap-3 border-b px-5
        py-2.5"
    >
      <span className="bg-bg-sunken size-8 shrink-0 rounded-full" />
      <div className="flex-1 space-y-1.5">
        <GhostLine width={`${35 + ((row * 13) % 30)}%`} />
        <GhostLine width="20%" />
      </div>
      <GhostLine width="2.5rem" />
    </div>
  ));
}

export default function TimeOffCard({ merchantId, styles }) {
  const { data, isLoading, isLoadingError, error } = useQuery({
    ...dashboardQueries.timeOff(merchantId),
    refetchInterval: REFRESH_INTERVAL,
  });

  return (
    <Card styles={`flex min-h-0 flex-col overflow-hidden p-0! ${styles}`}>
      <CardHeader title="Time off" />
      {isLoadingError ? (
        <CardError error={error} />
      ) : isLoading ? (
        <Loading>
          <StripHeader>
            <span className="flex h-4 items-center">
              <GhostLine width="4rem" />
            </span>
          </StripHeader>
          <GhostTimeOffRows />
        </Loading>
      ) : data.length === 0 ? (
        <EmptyState
          preview={<GhostTimeOffRows />}
          icon={BeachIcon}
          title="No time off planned"
          text="Full days blocked in the next month."
        />
      ) : (
        <TimeOffList entries={data} />
      )}
    </Card>
  );
}

function TimeOffList({ entries: apiEntries }) {
  const today = startOfToday();
  const entries = apiEntries.map((entry) => ({
    ...entry,
    name: toAvatar(entry).name,
    day: dateStringToLocalDate(entry.day),
  }));

  const groups = [
    { title: "Away today", entries: entries.filter((e) => e.day <= today) },
    { title: "Coming up", entries: entries.filter((e) => e.day > today) },
  ].filter((group) => group.entries.length > 0);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {groups.map((group) => (
        <section key={group.title}>
          <StripHeader>{group.title}</StripHeader>
          <ul className="divide-border-subtle divide-y">
            {group.entries.map((entry) => {
              const away = entry.day <= today;
              return (
                <li
                  key={`${entry.employee_id}-${entry.day.toISOString()}-${entry.reason}`}
                  className="flex items-center gap-3 px-5 py-2.5"
                >
                  <MemberAvatar person={entry} away={away} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entry.name}</p>
                    <p className="text-fg-muted truncate text-xs">
                      {entry.reason}
                    </p>
                  </div>
                  {!away && (
                    <p className="shrink-0 text-sm tabular-nums">
                      {entry.day.toLocaleDateString([], {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
