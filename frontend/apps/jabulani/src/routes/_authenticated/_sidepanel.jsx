import {
  Calendar02Icon,
  CorporateIcon,
  DashboardSquare01Icon,
  LayoutLeftIcon,
  LinkSquare02Icon,
  Logout05Icon,
  Menu01Icon,
  Moon02Icon,
  Note01Icon,
  RepeatIcon,
  Settings02Icon,
  StarIcon,
  Sun03Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import {
  Avatar,
  Icon,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  ServerError,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@reservations/components";
import { BottomNav, BottomNavContext } from "@reservations/jabulani/components";
import { ACTIONS, useAuth, useSignOut } from "@reservations/jabulani/lib";
import {
  TANGO_URL,
  toAvatar,
  useTheme,
  useWindowSize,
} from "@reservations/lib";
import {
  createFileRoute,
  Link,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/_authenticated/_sidepanel")({
  component: SidePanelLayout,
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function SidePanelLayout() {
  const { isWindowSmall } = useWindowSize();

  return isWindowSmall ? <MobileLayout /> : <DesktopLayout />;
}

const MENU_PATHS = ["/menu", "/services", "/team", "/reviews", "/settings"];

// form pages have their own save actions at the bottom, the bar steps aside
const FORM_PATHS = [
  /^\/customers\/(new|edit\/)/,
  /^\/services\/(new|edit\/|team-member-settings\/)/,
  /^\/team\/members\/(new|edit\/)/,
  /^\/settings\/./,
];

// pages that put a create button next to the bar, known up front so the button
// shows while the page is still loading
const ACTION_PATHS = ["/customers", "/services", "/team/members"];

function MobileLayout() {
  const [actionSlot, setActionSlot] = useState(null);

  return (
    <BottomNavContext value={actionSlot}>
      {/* pages pad their bottom by --bottom-nav-space to scroll clear of the bar */}
      <div
        className="bg-bg flex h-dvh flex-col overflow-hidden
          [--bottom-nav-space:7rem] has-[>nav[inert]]:[--bottom-nav-space:0px]"
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          <Outlet />
        </div>
        <MobileTabBar onActionSlot={setActionSlot} />
      </div>
    </BottomNavContext>
  );
}

// subscribes to the path on its own so navigating only re-renders the bar
function MobileTabBar({ onActionSlot }) {
  const { can } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const canViewDashboard = can.do(ACTIONS.VIEW_DASHBOARD);

  // staff have no dashboard, so reviews takes its tab
  const tabs = [
    canViewDashboard && {
      href: "/dashboard",
      label: "Dashboard",
      icon: DashboardSquare01Icon,
    },
    { href: "/calendar", label: "Calendar", icon: Calendar02Icon },
    { href: "/customers", label: "Customers", icon: UserGroupIcon },
    !canViewDashboard && {
      href: "/reviews",
      label: "Reviews",
      icon: StarIcon,
    },
    { href: "/menu", label: "Menu", icon: Menu01Icon },
  ].filter(Boolean);

  const menuPaths = MENU_PATHS.filter(
    (path) => canViewDashboard || path !== "/reviews"
  );
  const activeIndex = tabs.findIndex((tab) =>
    tab.href === "/menu"
      ? menuPaths.some((path) => pathname.startsWith(path))
      : pathname.startsWith(tab.href)
  );

  const path = pathname.replace(/\/$/, "");
  const hasAction = path.startsWith("/calendar") || ACTION_PATHS.includes(path);

  const isHidden = FORM_PATHS.some((pattern) => pattern.test(pathname));

  return (
    <BottomNav
      tabs={tabs}
      activeIndex={activeIndex}
      hasAction={hasAction}
      isHidden={isHidden}
      onActionSlot={onActionSlot}
    />
  );
}

function DesktopLayout() {
  const [isCollapsed, setIsCollapsed] = useState(
    localStorage.getItem("sidepanel_collapsed") === "true"
  );

  const { firstName, lastName, role, merchantUrlName, employeeAvatarUrl, can } =
    useAuth();

  const { isDarkTheme, switchTheme } = useTheme();
  const signOut = useSignOut();

  const navigation = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: <Icon icon={DashboardSquare01Icon} styles="size-5" />,
      isHidden: !can.do(ACTIONS.VIEW_DASHBOARD),
    },
    {
      href: "/calendar",
      label: "Calendar",
      icon: <Icon icon={Calendar02Icon} styles="size-5" />,
    },
    {
      href: "/services",
      label: "Services",
      icon: <Icon icon={Note01Icon} styles="size-5" />,
    },
    {
      href: "/customers",
      label: "Customers",
      icon: <Icon icon={UserGroupIcon} styles="size-5" />,
    },
    {
      href: "/team",
      label: "Team",
      icon: <Icon icon={CorporateIcon} styles="size-5" />,
      isHidden: !can.do(ACTIONS.MANAGE_TEAM),
    },
    {
      href: "/reviews",
      label: "Reviews",
      icon: <Icon icon={StarIcon} styles="size-5" />,
    },
    {
      href: "/settings",
      label: "Settings",
      icon: <Icon icon={Settings02Icon} styles="size-5" />,
    },
  ];

  function withConditionalTooltip(condition, content, children) {
    if (!condition) return children;

    return (
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="right" sideOffset={4}>
          <p>{content}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  const { initials, name } = toAvatar({
    first_name: firstName,
    last_name: lastName,
  });

  return (
    <div className="bg-canvas flex h-dvh flex-col overflow-hidden">
      <header className="py-2 pl-4">
        <div className="mr-4 flex flex-row items-center justify-between">
          <div
            className={`${isCollapsed ? "w-8" : "w-40"} flex h-10 flex-row
              items-center gap-3 transition-normal duration-300 ease-in-out`}
          >
            <img
              className="h-full rounded-lg object-cover"
              src="https://dummyimage.com/160x40/d156c3/000000.jpg"
            />
          </div>
          <div className="flex flex-row items-center gap-2">
            <a
              className="text-fg-muted hover:bg-hover hover:text-fg flex
                flex-row items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm
                font-medium transition-colors"
              href={`${TANGO_URL}/m/${merchantUrlName}`}
            >
              <Icon icon={LinkSquare02Icon} styles="size-4" />
              <span>Live booking page</span>
            </a>
            <button
              aria-label="Switch theme"
              className="text-fg-muted hover:bg-hover hover:text-fg
                cursor-pointer rounded-lg p-2 transition-colors"
              onClick={switchTheme}
            >
              <Icon
                icon={Moon02Icon}
                altIcon={Sun03Icon}
                showAlt={isDarkTheme}
                styles="size-4.5"
              />
            </button>
          </div>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          className={`${isCollapsed ? "w-16" : "w-60"} bg-canvas relative flex
            h-full flex-col overflow-hidden transition-[width] duration-300`}
          aria-label="Sidepanel"
        >
          <div
            className="flex min-h-0 flex-1 flex-col justify-between px-3 py-2"
          >
            <ol className="flex flex-col space-y-1.5">
              {navigation
                .filter((item) => !item.isHidden)
                .map((item, index) => (
                  <li key={index}>
                    {withConditionalTooltip(
                      isCollapsed,
                      item.label,
                      <Link
                        to={item.href}
                        activeProps={{
                          className:
                            "bg-bg-raised! text-fg! shadow-card ring-border ring-1 [&>span:first-child]:text-fg-primary!",
                        }}
                        className={`${isCollapsed ? "h-9 w-10 justify-center" : "h-9 px-2.5"}
                        text-fg-muted hover:bg-hover hover:text-fg flex
                        items-center rounded-lg text-sm font-medium`}
                      >
                        <span className="text-fg-muted shrink-0">
                          {item.icon}
                        </span>
                        {!isCollapsed && (
                          <span className="ms-3 flex-1 whitespace-nowrap">
                            {item.label}
                          </span>
                        )}
                      </Link>
                    )}
                  </li>
                ))}
            </ol>
            <Popover>
              <PopoverTrigger>
                <div
                  className={`${isCollapsed ? "px-0 py-2 hover:bg-transparent" : "gap-2 p-2"}
                    hover:bg-hover flex flex-row items-center rounded-lg
                    transition-[padding,gap] duration-300 hover:cursor-pointer`}
                >
                  <Avatar
                    styles="size-9! text-xs! shrink-0"
                    img={employeeAvatarUrl}
                    initials={initials}
                  />
                  <div
                    className={`${isCollapsed ? "w-0 opacity-0" : "w-auto opacity-100"}
                      flex flex-1 flex-col items-start whitespace-nowrap`}
                  >
                    <span className="text-sm">{name}</span>
                    <span className="text-fg-muted text-xs capitalize">
                      {role}
                    </span>
                  </div>
                </div>
              </PopoverTrigger>
              <PopoverContent styles="w-fit!" align="start">
                <div
                  className="*:hover:bg-hover space-y-1 text-sm *:w-full
                    *:cursor-pointer *:rounded-lg *:p-2"
                >
                  <PopoverClose asChild>
                    <button
                      className="flex cursor-pointer flex-row items-center
                        gap-2"
                      onClick={() => {
                        localStorage.setItem(
                          "sidepanel_collapsed",
                          !isCollapsed
                        );
                        setIsCollapsed(!isCollapsed);
                      }}
                    >
                      <Icon icon={LayoutLeftIcon} styles="size-5" />
                      {isCollapsed ? "Expand sidepanel" : "Collapse sidepanel"}
                    </button>
                  </PopoverClose>
                  <a
                    className="flex flex-row items-center gap-2"
                    href={`${TANGO_URL}/home`}
                  >
                    <Icon icon={RepeatIcon} styles="size-5" />
                    Switch to customer account
                  </a>
                  <button
                    className="flex cursor-pointer flex-row items-center gap-2"
                    onClick={signOut}
                  >
                    <Icon icon={Logout05Icon} styles="size-5" />
                    Sign out
                  </button>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-2 pr-2">
          <div
            className="bg-bg border-border shadow-card flex min-h-0 min-w-0
              flex-1 flex-col overflow-y-auto rounded-t-2xl border border-b-0
              pb-2"
          >
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
