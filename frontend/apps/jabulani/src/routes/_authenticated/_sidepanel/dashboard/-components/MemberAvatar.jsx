import { Avatar } from "@reservations/components";
import { toAvatar } from "@reservations/lib";

export default function MemberAvatar({ person, away }) {
  const { img, initials, name } = toAvatar(person);
  return (
    <span className="relative shrink-0">
      <Avatar
        img={img}
        initials={initials}
        alt={name}
        styles="size-8! text-xs!"
      />
      {away && (
        <span
          className="bg-warning ring-bg-raised absolute -right-0.5 -bottom-0.5
            size-2.5 rounded-full ring-2"
        />
      )}
    </span>
  );
}
