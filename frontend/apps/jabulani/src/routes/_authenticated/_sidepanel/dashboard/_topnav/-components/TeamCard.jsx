import { UserAdd01Icon } from "@hugeicons/core-free-icons";
import { Card } from "@reservations/components";
import { toAvatar } from "@reservations/lib";
import { CardError, CardHeader, HeaderLink, StripHeader } from "./CardParts";
import EmptyState from "./EmptyState";
import MemberAvatar from "./MemberAvatar";
import { GHOST_ROWS, GhostLine, Loading } from "./Placeholders";

const ROLE_LABELS = { owner: "Owner", admin: "Admin", staff: "Staff" };

// the header, rows and placeholder rows share one grid so the columns line up
const teamColumns = (showRevenue) =>
  `grid grid-cols-[minmax(0,1fr)_9rem] items-center gap-x-6 ${
    showRevenue
      ? "md:grid-cols-[minmax(0,1.1fr)_4.5rem_4.5rem_7rem_minmax(0,1.6fr)]"
      : "md:grid-cols-[minmax(0,1.1fr)_4.5rem_4.5rem_minmax(0,1.6fr)]"
  }`;

const hours = (minutes) => Math.round(minutes / 60);

function GhostMemberRows({ columns, showRevenue, loading }) {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className={`${columns} border-border-subtle border-b px-5
        ${loading ? "py-2.5" : "py-3.5"}`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`size-8 shrink-0 rounded-full ${
            loading
              ? "bg-bg-sunken"
              : "border-border-strong border border-dashed"
            }`}
        />
        <div className="space-y-1.5">
          <GhostLine width={`${6 + (row % 3)}rem`} />
          <GhostLine width="3rem" />
        </div>
      </div>
      <GhostLine width="1.5rem" styles="ml-auto hidden md:block" />
      <GhostLine width="1rem" styles="ml-auto hidden md:block" />
      {showRevenue && (
        <GhostLine width="4rem" styles="ml-auto hidden md:block" />
      )}
      <GhostLine width={`${40 + ((row * 17) % 45)}%`} />
    </div>
  ));
}

function TeamColumnsHeader({ columns, showRevenue }) {
  return (
    <StripHeader styles={columns}>
      <span>Member</span>
      <span className="hidden text-right md:block">Bookings</span>
      <span className="hidden text-right md:block">No-shows</span>
      {showRevenue && (
        <span className="hidden text-right md:block">Revenue</span>
      )}
      <span>Hours booked</span>
    </StripHeader>
  );
}

export default function TeamCard({ overview, showRevenue, styles }) {
  const columns = teamColumns(showRevenue);

  if (!overview.data) {
    return (
      <Card
        styles={`flex min-h-0 flex-col overflow-hidden p-0! h-80 2xl:h-auto
          ${styles}`}
      >
        <CardHeader title="Team" />
        {overview.isError ? (
          <CardError error={overview.error} />
        ) : (
          <Loading>
            <TeamColumnsHeader columns={columns} showRevenue={showRevenue} />
            <GhostMemberRows
              columns={columns}
              showRevenue={showRevenue}
              loading
            />
          </Loading>
        )}
      </Card>
    );
  }

  const team = overview.data.team;

  return (
    <Card
      styles={`flex min-h-0 flex-col overflow-hidden p-0! max-h-[32rem]
        2xl:max-h-none ${styles}`}
    >
      <CardHeader
        title="Team"
        action={<HeaderLink to="/team">Manage team</HeaderLink>}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <TeamColumnsHeader columns={columns} showRevenue={showRevenue} />
        <ul className="divide-border-subtle divide-y">
          {team.map((member) => {
            const { name } = toAvatar(member);
            const booked = hours(member.booked_minutes);
            const working = hours(member.capacity_minutes);
            const share =
              member.capacity_minutes > 0
                ? Math.min(member.booked_minutes / member.capacity_minutes, 1)
                : 0;
            return (
              <li key={member.id} className={`${columns} px-5 py-2.5 text-sm`}>
                <div className="flex min-w-0 items-center gap-3">
                  <MemberAvatar person={member} away={member.away_today} />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{name}</p>
                    <p className="text-fg-muted truncate text-xs">
                      {member.away_today
                        ? "Off today"
                        : ROLE_LABELS[member.role]}
                    </p>
                  </div>
                </div>
                <span className="hidden text-right tabular-nums md:block">
                  {member.bookings}
                </span>
                <span
                  className={`hidden text-right tabular-nums md:block
                  ${member.no_shows ? "" : "text-fg-muted"}`}
                >
                  {member.no_shows}
                </span>
                {showRevenue && (
                  <span className="hidden text-right tabular-nums md:block">
                    {member.formatted_revenue}
                  </span>
                )}
                <div
                  className="flex items-center gap-4"
                  title={`${booked} of ${working} working hours booked`}
                >
                  <div
                    className="bg-bg-sunken h-1.5 flex-1 overflow-hidden
                      rounded-full"
                  >
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${share * 100}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-right tabular-nums md:w-20">
                    {booked}
                    <span className="text-fg-muted"> / {working} h</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        {team.length <= 1 && (
          <div className="border-border-subtle flex flex-1 border-t">
            <EmptyState
              preview={
                <GhostMemberRows columns={columns} showRevenue={showRevenue} />
              }
              icon={UserAdd01Icon}
              title="Invite your team"
              text="Compare bookings and hours across everyone."
              action={{ to: "/team/invitations", label: "Invite members" }}
            />
          </div>
        )}
      </div>
    </Card>
  );
}
