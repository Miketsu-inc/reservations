import { ServerError } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { createFileRoute } from "@tanstack/react-router";
import { reviewsListFilters } from "../../-components/dashboard/ReviewsCard";
import OverviewDashboard, {
  DEFAULT_PERIOD,
} from "../../-components/OverviewDashboard";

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
    const prefetch = (query) => void queryClient.query(query).catch(() => {});

    prefetch(dashboardQueries.overview(merchantId, DEFAULT_PERIOD));
    prefetch(dashboardQueries.timeOff(merchantId));
    prefetch(dashboardQueries.customersDueBack(merchantId));
    prefetch(dashboardQueries.setup(merchantId));
    prefetch(reviewQueries.stats(merchantId));
    void queryClient
      .infiniteQuery(reviewQueries.list(merchantId, reviewsListFilters))
      .catch(() => {});
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});
