import { lazyRouteComponent } from "@tanstack/react-router";

export const PERIODS = [7, 30];
export const PERIOD_KEY = "dashboard_period";

export function storedPeriod() {
  const period = Number(localStorage.getItem(PERIOD_KEY));
  return PERIODS.includes(period) ? period : PERIODS[0];
}

export const reviewsListFilters = { limit: 6 };

export const REFRESH_INTERVAL = 60 * 1000;

export const MAX_LOADER_WAIT_MS = 200;

// React.lazy would show its fallback even when the chart is already loaded
export const DayChart = lazyRouteComponent(() => import("./DayChart"));

export const GHOST_ROWS = [0, 1, 2, 3, 4, 5];
