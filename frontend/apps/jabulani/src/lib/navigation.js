import {
  Calendar02Icon,
  CorporateIcon,
  DashboardSquare01Icon,
  Note01Icon,
  Settings02Icon,
  StarIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { useAuth } from "./auth";
import { ACTIONS } from "./permissions";

const PAGES = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: DashboardSquare01Icon,
    action: ACTIONS.VIEW_DASHBOARD,
    isTab: true,
  },
  { href: "/calendar", label: "Calendar", icon: Calendar02Icon, isTab: true },
  { href: "/services", label: "Services", icon: Note01Icon },
  {
    href: "/customers",
    label: "Customers",
    icon: UserGroupIcon,
    isTab: true,
  },
  {
    href: "/team",
    label: "Team",
    icon: CorporateIcon,
    action: ACTIONS.MANAGE_TEAM,
  },
  { href: "/reviews", label: "Reviews", icon: StarIcon },
  { href: "/settings", label: "Settings", icon: Settings02Icon },
];

// below lg the tabs go in the bottom bar and the other pages on the menu page
export function useNavigation() {
  const { can } = useAuth();
  const pages = PAGES.filter((page) => !page.action || can.do(page.action));
  const hasDashboard = pages.some((page) => page.href === "/dashboard");
  // staff have no dashboard, reviews takes its tab
  const isTab = (page) =>
    page.isTab || (!hasDashboard && page.href === "/reviews");

  return {
    pages,
    tabs: pages.filter(isTab),
    menuPages: pages.filter((page) => !isTab(page)),
  };
}

export function isUnder(pathname, href) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
