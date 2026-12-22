import { StarIcon } from "@hugeicons/core-free-icons";
import { Button, Icon, Loading, ServerError } from "@reservations/components";
import { serviceQueries } from "@reservations/jabulani/api/services";
import { teamQueries } from "@reservations/jabulani/api/team";
import {
  reviewMutations,
  reviewQueries,
} from "@reservations/jabulani/api/reviews";
import { MenuBackLink } from "@reservations/jabulani/components";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import ReportReviewModal from "./-components/ReportReviewModal";
import ReviewCard from "./-components/ReviewCard";
import ReviewFilters from "./-components/ReviewFilters";
import ReviewSummary from "./-components/ReviewSummary";

const REPLY_FILTERS = ["unreplied", "replied"];

const INITIAL_FILTERS = {
  stars: "all",
  hasReply: "all",
  employeeIds: [],
  serviceIds: [],
  search: "",
  sort: "newest",
};

export const Route = createFileRoute("/_authenticated/_sidepanel/reviews/")({
  component: MerchantReviewsPage,
  validateSearch: (search) => ({
    reply: REPLY_FILTERS.includes(search.reply) ? search.reply : undefined,
  }),
  loaderDeps: ({ search: { reply } }) => ({ reply }),
  loader: ({
    deps: { reply },
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    void queryClient.query(reviewQueries.stats(merchantId)).catch(() => {});
    void queryClient
      .infiniteQuery(
        reviewQueries.list(merchantId, reply ? { hasReply: reply } : {})
      )
      .catch(() => {});
    void queryClient.query(serviceQueries.active(merchantId)).catch(() => {});
    void queryClient.query(teamQueries.active(merchantId)).catch(() => {});
  },
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function MerchantReviewsPage() {
  const { merchantId, can } = useAuth();
  const { showToast } = useToast();

  const { reply: replyFilter } = Route.useSearch();
  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    hasReply: replyFilter ?? INITIAL_FILTERS.hasReply,
  }));
  const [reportingReview, setReportingReview] = useState(null);

  const {
    data,
    isLoading: isReviewsLoading,
    isError: isReviewsError,
    error: reviewsError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery(reviewQueries.list(merchantId, filters));

  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    error: statsError,
  } = useQuery(reviewQueries.stats(merchantId));
  const reply = useMutation(reviewMutations.reply(merchantId));
  const deleteReply = useMutation(reviewMutations.deleteReply(merchantId));
  const report = useMutation(reviewMutations.report(merchantId));

  const { data: serviceCategories = [] } = useQuery(
    serviceQueries.active(merchantId)
  );
  const services = useMemo(
    () => serviceCategories.flatMap((cat) => cat.services || []),
    [serviceCategories]
  );
  const { data: team = [] } = useQuery(teamQueries.active(merchantId));

  const allReviews = useMemo(
    () => data?.pages.flatMap((page) => page.reviews) ?? [],
    [data]
  );

  const displayedReviews = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    if (!term) return allReviews;

    return allReviews.filter((review) => {
      const customerName =
        `${review.customer?.first_name} ${review.customer?.last_name}`.toLowerCase();
      return customerName.includes(term);
    });
  }, [allReviews, filters.search]);

  const hasActiveFilters =
    filters.stars !== "all" ||
    filters.hasReply !== "all" ||
    filters.employeeIds.length > 0 ||
    filters.serviceIds.length > 0 ||
    filters.search.trim() !== "";

  const matchingCount = hasActiveFilters
    ? displayedReviews.length
    : (stats?.total_reviews ?? allReviews.length);

  function handleFilterChange(changes) {
    setFilters((prev) => ({ ...prev, ...changes }));
  }

  async function handleReply(reviewId, comment) {
    await reply.mutateAsync({ reviewId, comment });
    showToast({ message: "Reply saved successfully", variant: "success" });
  }

  async function handleReport(reviewId, reason, details) {
    await report.mutateAsync({ reviewId, reason, details });
    showToast({
      message: "Review reported for moderation",
      variant: "success",
    });
  }

  function handleDeleteReply(reviewId) {
    deleteReply.mutate(reviewId, {
      onSuccess: () =>
        showToast({
          message: "Reply deleted successfully",
          variant: "success",
        }),
      onError: (error) =>
        showToast({
          message: error.message || "Failed to delete reply",
          variant: "error",
        }),
    });
  }

  return (
    <div
      className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-3 pt-4 pb-4
        sm:px-5 sm:pb-6"
    >
      <div className="flex flex-col gap-3">
        <div>
          {/* staff get reviews as a tab instead of through the menu */}
          {can.do(ACTIONS.VIEW_DASHBOARD) && <MenuBackLink />}
          <h1 className="text-xl font-semibold">Reviews</h1>
          <p className="text-fg-muted text-sm">
            Manage your client feedback, ratings, and replies.
          </p>
        </div>

        <ReviewSummary
          stats={stats}
          isLoading={isStatsLoading}
          isError={isStatsError}
          error={statsError}
          selectedRating={filters.stars}
          onSelectRating={(star) => handleFilterChange({ stars: star })}
        />
      </div>

      <ReviewFilters
        filters={filters}
        onChange={handleFilterChange}
        services={services}
        team={team}
        totalCount={matchingCount}
      />

      {isReviewsError ? (
        <ServerError error={reviewsError?.message} />
      ) : isReviewsLoading ? (
        <Loading />
      ) : displayedReviews.length === 0 ? (
        <div
          className="text-fg-muted my-12 flex flex-col items-center gap-3
            text-center"
        >
          <Icon icon={StarIcon} styles="size-12 text-border-strong" />
          <p className="text-fg">
            {hasActiveFilters ? "No matching reviews" : "No reviews yet"}
          </p>
          <p className="max-w-md text-sm">
            {hasActiveFilters
              ? "Try adjusting or clearing your filters to see more client reviews."
              : "When customers complete their bookings and leave feedback, their ratings and reviews will appear here."}
          </p>
          {hasActiveFilters && (
            <Button
              variant="secondary"
              styles="px-3 py-1.5 text-sm"
              buttonText="Clear filters"
              type="button"
              onClick={() => setFilters(INITIAL_FILTERS)}
            />
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {displayedReviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              onReply={handleReply}
              onDeleteReply={handleDeleteReply}
              onReport={setReportingReview}
            />
          ))}

          {hasNextPage && (
            <Button
              variant="secondary"
              styles="w-full py-2.5 text-sm"
              buttonText="Load more reviews"
              type="button"
              isLoading={isFetchingNextPage}
              onClick={() => fetchNextPage()}
            />
          )}
        </div>
      )}

      <ReportReviewModal
        isOpen={Boolean(reportingReview)}
        review={reportingReview}
        onClose={() => setReportingReview(null)}
        onSubmit={handleReport}
      />
    </div>
  );
}
