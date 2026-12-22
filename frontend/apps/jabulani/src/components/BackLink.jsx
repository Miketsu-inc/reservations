import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { Link } from "@tanstack/react-router";

export function BackLink({ to, children }) {
  return (
    <Link
      to={to}
      className="text-fg-muted hover:text-fg -ml-1 flex w-fit items-center gap-1
        text-base font-medium"
    >
      <Icon icon={ArrowLeft01Icon} styles="size-5" />
      {children}
    </Link>
  );
}
