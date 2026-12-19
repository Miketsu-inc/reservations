import { BeachIcon } from "@hugeicons/core-free-icons";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardError,
  CardHeader,
  EmptyState,
  fullName,
  GhostListRows,
  LoadingRows,
  MemberAvatar,
  parseDay,
  shortDate,
  startOfToday,
  StripHeader,
} from "./ui";

export default function TimeOffCard({ merchantId, styles }) {
  const { data, isLoading, isError, error } = useQuery(
    dashboardQueries.timeOff(merchantId)
  );

  return (
    <Card styles={styles}>
      <CardHeader title="Time off" />
      {isError ? (
        <CardError error={error} />
      ) : isLoading ? (
        <LoadingRows />
      ) : data.length === 0 ? (
        <EmptyState
          preview={<GhostListRows />}
          icon={BeachIcon}
          title="No time off planned"
          text="Full days blocked in the calendar for the next month show up here."
          action={{ to: "/calendar", label: "Open calendar" }}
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
    name: fullName(entry),
    start: parseDay(entry.start),
    end: parseDay(entry.end),
  }));

  const groups = [
    { title: "Away now", entries: entries.filter((e) => e.start <= today) },
    { title: "Coming up", entries: entries.filter((e) => e.start > today) },
  ].filter((group) => group.entries.length > 0);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      {groups.map((group) => (
        <section key={group.title}>
          <StripHeader>{group.title}</StripHeader>
          <ul className="divide-border-subtle divide-y">
            {group.entries.map((entry) => {
              const away = entry.start <= today;
              const sameDay = entry.start.getTime() === entry.end.getTime();
              const dates = away
                ? `Until ${shortDate(entry.end)}`
                : sameDay
                  ? shortDate(entry.start)
                  : entry.start.getMonth() === entry.end.getMonth()
                    ? `${entry.start.getDate()} – ${shortDate(entry.end)}`
                    : `${shortDate(entry.start)} – ${shortDate(entry.end)}`;
              return (
                <li
                  key={`${entry.employee_id}-${entry.start.toISOString()}-${entry.reason}`}
                  className="flex items-center gap-3 px-5 py-2.5"
                >
                  <MemberAvatar name={entry.name} away={away} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entry.name}</p>
                    <p className="text-fg-muted truncate text-xs">
                      {entry.reason}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm tabular-nums">{dates}</p>
                    <p className="text-fg-muted text-xs">
                      {entry.days === 1 ? "1 day" : `${entry.days} days`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
