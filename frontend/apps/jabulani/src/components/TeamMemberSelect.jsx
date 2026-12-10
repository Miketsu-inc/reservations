import { Avatar, Select, ServerError } from "@reservations/components";
import { calendarQueries } from "@reservations/jabulani/api/calendar";
import { useAuth } from "@reservations/jabulani/lib";
import { toAvatar } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";

export default function TeamMemberSelect({
  value,
  onSelect,
  hideWhenSingle = true,
  labelText = "Team member",
  placeholder = "Select a team member",
  allowedMemberIds,
  disabled,
  ...props
}) {
  const { merchantId } = useAuth();
  const {
    data: team = [],
    isLoading,
    isError,
    error,
  } = useQuery(calendarQueries.team(merchantId));

  if (isError) {
    return <ServerError error={error.message || error} />;
  }

  if (!isLoading && hideWhenSingle && team.length <= 1) {
    return null;
  }

  const options = team
    .filter(
      (member) =>
        !allowedMemberIds ||
        allowedMemberIds.includes(member.id) ||
        member.id === value
    )
    .map((member) => {
      const { img, initials, name } = toAvatar(member);
      return {
        value: member.id,
        label: name,
        icon: (
          <Avatar styles="size-6! text-[10px]!" img={img} initials={initials} />
        ),
      };
    });

  return (
    <Select
      {...props}
      options={options}
      value={value}
      onSelect={onSelect}
      labelText={labelText}
      placeholder={isLoading ? "Loading team members..." : placeholder}
      disabled={isLoading || disabled}
    />
  );
}
