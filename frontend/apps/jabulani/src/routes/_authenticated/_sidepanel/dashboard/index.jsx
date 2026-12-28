import { ServerError } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { ACTIONS, createPermissionChecker } from "@reservations/jabulani/lib";
import { createFileRoute, redirect } from "@tanstack/react-router";
import {
  reviewsListFilters,
  storedPeriod,
} from "./-components/dashboardConfig";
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
  loader: ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    void queryClient
      .query(dashboardQueries.overview(merchantId, storedPeriod()))
      .catch(() => {});
    void queryClient
      .query(dashboardQueries.timeOff(merchantId))
      .catch(() => {});
    void queryClient.query(reviewQueries.stats(merchantId)).catch(() => {});
    void queryClient
      .infiniteQuery(reviewQueries.list(merchantId, reviewsListFilters))
      .catch(() => {});
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});
