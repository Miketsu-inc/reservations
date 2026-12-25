import {
  LinkSquare02Icon,
  Logout05Icon,
  Moon02Icon,
  RepeatIcon,
} from "@hugeicons/core-free-icons";
import { Icon, Switch } from "@reservations/components";
import { useAuth, useNavigation, useSignOut } from "@reservations/jabulani/lib";
import { TANGO_URL, useTheme, useWindowSize } from "@reservations/lib";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/_sidepanel/menu")({
  component: MenuPage,
});

// the bottom bar's overflow page, desktop has everything in the sidepanel
function MenuPage() {
  const { isWindowSmall } = useWindowSize();
  const { merchantUrlName } = useAuth();
  const { menuPages } = useNavigation();
  const { isDarkTheme, switchTheme } = useTheme();
  const signOut = useSignOut();

  if (!isWindowSmall) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Menu</h1>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {menuPages.map((page) => (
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
