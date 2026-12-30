import { ServerError } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { ACTIONS, createPermissionChecker } from "@reservations/jabulani/lib";
import { createFileRoute, redirect } from "@tanstack/react-router";
import {
  MAX_LOADER_WAIT_MS,
  reviewsListFilters,
  storedPeriod,
} from "./-components/dashboardConfig";
import { DayChart } from "./-components/MetricsCard";
import OverviewDashboard from "./-components/OverviewDashboard";

export const Route = createFileRoute("/_authenticated/_sidepanel/dashboard/")({
  beforeLoad: ({ context: { authContext } }) => {
    const can = createPermissionChecker(
      authContext?.permissions,
      authContext?.employeeId
    );

    if (!can.do(ACTIONS.VIEW_DASHBOARD)) {
      throw redirect({ to: "/calendar", replace: true });
    }
  },
  component: OverviewDashboard,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    const loaded = Promise.allSettled([
      queryClient.query({
        ...dashboardQueries.overview(merchantId, storedPeriod()),
        staleTime: Infinity,
      }),
      queryClient.query({
        ...dashboardQueries.timeOff(merchantId),
        staleTime: Infinity,
      }),
      queryClient.query({
        ...reviewQueries.stats(merchantId),
        staleTime: Infinity,
      }),
      queryClient.infiniteQuery({
        ...reviewQueries.list(merchantId, reviewsListFilters),
        staleTime: Infinity,
      }),
      DayChart.preload?.(),
    ]);

    // fast loads open the finished page, slow ones fall back to placeholders
    await Promise.race([
      loaded,
      new Promise((resolve) => setTimeout(resolve, MAX_LOADER_WAIT_MS)),
    ]);
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});
