import { BeachIcon } from "@hugeicons/core-free-icons";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { dateStringToLocalDate, toAvatar } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardError,
  CardHeader,
  EmptyState,
  GhostListRows,
  LoadingRows,
  MemberAvatar,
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
                      {shortDate(entry.day)}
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
