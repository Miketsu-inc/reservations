import {
  CorporateIcon,
  LinkSquare02Icon,
  Logout05Icon,
  Moon02Icon,
  Note01Icon,
  RepeatIcon,
  Settings02Icon,
  StarIcon,
} from "@hugeicons/core-free-icons";
import { Icon, Switch } from "@reservations/components";
import { ACTIONS, useAuth, useSignOut } from "@reservations/jabulani/lib";
import { TANGO_URL, useTheme, useWindowSize } from "@reservations/lib";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/menu")({
  component: MenuPage,
});

// the bottom bar's overflow page, desktop has everything in the sidepanel
function MenuPage() {
  const { isWindowSmall } = useWindowSize();
  const { merchantUrlName, can } = useAuth();
  const { isDarkTheme, switchTheme } = useTheme();
  const signOut = useSignOut();

  if (!isWindowSmall) {
    return <Navigate to="/" replace />;
  }

  const pages = [
    { href: "/services", label: "Services", icon: Note01Icon },
    can.do(ACTIONS.MANAGE_TEAM) && {
      href: "/team",
      label: "Team",
      icon: CorporateIcon,
    },
    // without the dashboard, reviews has its own tab
    can.do(ACTIONS.VIEW_DASHBOARD) && {
      href: "/reviews",
      label: "Reviews",
      icon: StarIcon,
    },
    { href: "/settings", label: "Settings", icon: Settings02Icon },
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4 px-4 pt-4 pb-(--bottom-nav-space)">
      <h1 className="text-xl font-semibold">Menu</h1>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {pages.map((page) => (
          <li key={page.href}>
            <Link
              to={page.href}
              className="bg-bg-raised border-border shadow-card hover:bg-hover
                flex flex-col gap-3 rounded-xl border p-4 font-medium"
            >
              <Icon icon={page.icon} styles="size-6" />
              {page.label}
            </Link>
          </li>
        ))}
      </ul>
      <ul
        className="bg-bg-raised border-border divide-border-subtle shadow-card
          divide-y rounded-xl border"
      >
        <li>
          <MenuRow
            as="a"
            href={`${TANGO_URL}/m/${merchantUrlName}`}
            icon={LinkSquare02Icon}
          >
            Live booking page
          </MenuRow>
        </li>
        <li>
          <MenuRow as="div" icon={Moon02Icon}>
            Dark mode
            <Switch
              defaultValue={isDarkTheme}
              onSwitch={switchTheme}
              aria-label="Dark mode"
              styles="ml-auto"
            />
          </MenuRow>
        </li>
        <li>
          <MenuRow as="a" href={`${TANGO_URL}/home`} icon={RepeatIcon}>
            Switch to customer account
          </MenuRow>
        </li>
      </ul>
      <MenuRow
        as="button"
        onClick={signOut}
        icon={Logout05Icon}
        isDanger
        styles="bg-bg-raised border-border shadow-card cursor-pointer rounded-xl
          border text-left"
      >
        Sign out
      </MenuRow>
    </div>
  );
}

function MenuRow({
  as: Element,
  icon,
  isDanger,
  styles = "",
  children,
  ...props
}) {
  return (
    <Element
      className={`flex w-full items-center gap-3 px-4 py-3.5 font-medium
        ${isDanger ? "text-fg-danger" : ""} ${styles}`}
      {...props}
    >
      <Icon
        icon={icon}
        styles={`size-5 shrink-0 ${isDanger ? "" : "text-fg-muted"}`}
      />
      {children}
    </Element>
  );
}
