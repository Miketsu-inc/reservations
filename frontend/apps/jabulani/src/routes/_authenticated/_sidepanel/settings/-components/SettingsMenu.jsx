import {
  ArrowRight01Icon,
  Briefcase04Icon,
  Calendar02Icon,
  Clock01Icon,
  CreditCardIcon,
  Link01Icon,
  Location01Icon,
  TimeScheduleIcon,
  UnavailableIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { Link } from "@tanstack/react-router";

const GROUPS = [
  {
    label: "Business",
    items: [
      { to: "/settings/merchant", label: "Profile", icon: Briefcase04Icon },
      { to: "/settings/location", label: "Location", icon: Location01Icon },
      {
        to: "/settings/business-hours",
        label: "Business hours",
        icon: Clock01Icon,
      },
    ],
  },
  {
    label: "Booking",
    items: [
      {
        to: "/settings/scheduling",
        label: "Scheduling",
        icon: TimeScheduleIcon,
      },
      {
        to: "/settings/blocked-time-types",
        label: "Blocked time types",
        icon: UnavailableIcon,
      },
      { to: "/settings/calendar", label: "Calendar", icon: Calendar02Icon },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/settings/integrations", label: "Integrations", icon: Link01Icon },
      { to: "/settings/billing", label: "Billing", icon: CreditCardIcon },
    ],
  },
];

export function getSettingsLabel(pathname) {
  return GROUPS.flatMap((group) => group.items).find(
    (item) => item.to === pathname
  )?.label;
}

export function SettingsNav() {
  return (
    <nav aria-label="Settings" className="flex flex-col gap-5">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="text-fg-muted px-2.5 pb-1.5 text-xs font-medium">
            {group.label}
          </p>
          <ol className="flex flex-col gap-1">
            {group.items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  activeProps={{
                    className:
                      "bg-bg-raised! text-fg! shadow-card ring-border ring-1 [&>svg]:text-fg-primary!",
                  }}
                  className="text-fg-muted hover:bg-hover hover:text-fg flex h-9
                    items-center gap-3 rounded-lg px-2.5 text-sm font-medium"
                >
                  <Icon icon={item.icon} styles="size-4.5 shrink-0" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  );
}

export function SettingsList() {
  return (
    <nav aria-label="Settings" className="flex flex-col gap-5">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="text-fg-muted px-1 pb-2 text-sm font-medium">
            {group.label}
          </p>
          <ol
            className="bg-bg-raised border-border divide-border-subtle divide-y
              rounded-xl border"
          >
            {group.items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="flex items-center gap-3 px-4 py-3.5 text-sm
                    font-medium"
                >
                  <Icon
                    icon={item.icon}
                    styles="size-5 shrink-0 text-fg-muted"
                  />
                  <span className="flex-1">{item.label}</span>
                  <Icon
                    icon={ArrowRight01Icon}
                    styles="size-4.5 shrink-0 text-fg-muted"
                  />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  );
}
