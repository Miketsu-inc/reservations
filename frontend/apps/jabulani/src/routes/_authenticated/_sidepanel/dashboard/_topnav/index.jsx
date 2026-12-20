import { ServerError } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { createFileRoute } from "@tanstack/react-router";
import { reviewsListFilters } from "./-components/ReviewsCard";
import OverviewDashboard, {
  DEFAULT_PERIOD,
} from "./-components/OverviewDashboard";

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/dashboard/_topnav/"
)({
  component: OverviewDashboard,
  loader: ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    void queryClient
      .query(dashboardQueries.overview(merchantId, DEFAULT_PERIOD))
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
