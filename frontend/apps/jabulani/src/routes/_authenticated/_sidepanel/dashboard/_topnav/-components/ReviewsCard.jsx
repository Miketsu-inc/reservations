import { ArrowTurnBackwardIcon, StarIcon } from "@hugeicons/core-free-icons";
import { Card, Icon, StarRating } from "@reservations/components";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { formatRelativeDate, toAvatar } from "@reservations/lib";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CardError, CardHeader, HeaderLink } from "./CardParts";
import EmptyState from "./EmptyState";
import { GHOST_ROWS, GhostLine, Loading } from "./Placeholders";

const LATEST_LIMIT = 6;

const relativeDay = (date) =>
  formatRelativeDate(date).replace(/^(Today|Yesterday)$/, (word) =>
    word.toLowerCase()
  );

export const reviewsListFilters = { limit: LATEST_LIMIT };

function GhostReviewRows() {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className="border-border-subtle space-y-2 border-b px-5 py-3"
    >
      <GhostLine width="90%" />
      <GhostLine width={`${50 + ((row * 11) % 30)}%`} />
      <GhostLine width={`${5 + (row % 3)}rem`} styles="mt-3" />
    </div>
  ));
}

function GhostSummary() {
  return (
    <div
      className="border-border-subtle short:py-3 flex shrink-0 items-center
        gap-6 border-b px-5 py-4"
    >
      <div className="w-16 shrink-0">
        <span className="bg-bg-sunken block h-7.5 w-12 rounded-md" />
        <GhostLine width="4.5rem" styles="mt-3" />
        <GhostLine width="3.5rem" styles="mt-3" />
      </div>
      <ul className="flex-1 space-y-1">
        {[5, 4, 3, 2, 1].map((star) => (
          <li key={star} className="flex h-4 items-center gap-2">
            <GhostLine width="0.5rem" />
            <span className="bg-bg-sunken h-1.5 flex-1 rounded-full" />
            <GhostLine width="1.5rem" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ReviewsCard({ merchantId, styles }) {
  const stats = useQuery(reviewQueries.stats(merchantId));
  const latest = useInfiniteQuery(
    reviewQueries.list(merchantId, reviewsListFilters)
  );

  return (
    <Card styles={`flex min-h-0 flex-col overflow-hidden p-0! ${styles}`}>
      <CardHeader
        title="Reviews"
        action={
          stats.data?.total_reviews > 0 && (
            <HeaderLink to="/customers/reviews">View all</HeaderLink>
          )
        }
      />
      {stats.isError || latest.isError ? (
        <CardError error={stats.error ?? latest.error} />
      ) : stats.isLoading || latest.isLoading ? (
        <Loading>
          <GhostSummary />
          <GhostReviewRows />
        </Loading>
      ) : stats.data.total_reviews === 0 ? (
        <EmptyState
          preview={<GhostReviewRows />}
          icon={StarIcon}
          title="No reviews yet"
          text="Ratings show up here after visits."
        />
      ) : (
        <ReviewsBody
          stats={stats.data}
          reviews={latest.data.pages[0]?.reviews ?? []}
        />
      )}
    </Card>
  );
}

function ReviewsBody({ stats, reviews }) {
  const split = [
    stats.count_5_star,
    stats.count_4_star,
    stats.count_3_star,
    stats.count_2_star,
    stats.count_1_star,
  ];
  const most = Math.max(...split, 1);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className="border-border-subtle short:py-3 flex shrink-0 items-center
          gap-6 border-b px-5 py-4"
      >
        <div className="shrink-0">
          <p
            className="text-3xl leading-none font-semibold tracking-tight
              tabular-nums"
          >
            {stats.average_rating.toFixed(1)}
          </p>
          <div
            className="mt-2"
            role="img"
            aria-label={`${stats.average_rating.toFixed(1)} out of 5`}
          >
            <StarRating
              value={Math.round(stats.average_rating)}
              iconStyles="size-3.5"
              styles="gap-px"
            />
          </div>
          <p className="text-fg-muted mt-1.5 text-xs whitespace-nowrap">
            {stats.total_reviews}{" "}
            {stats.total_reviews === 1 ? "review" : "reviews"}
          </p>
        </div>
        <ul className="flex-1 space-y-1">
          {split.map((count, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span className="text-fg-muted w-2 tabular-nums">{5 - i}</span>
              <div
                className="bg-bg-sunken h-1.5 flex-1 overflow-hidden
                  rounded-full"
              >
                <div
                  className="bg-warning h-full rounded-full"
                  style={{ width: `${(count / most) * 100}%` }}
                />
              </div>
              <span className="text-fg-muted w-6 text-right tabular-nums">
                {count}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {stats.unreplied > 0 && (
        <Link
          to="/customers/reviews"
          search={{ reply: "unreplied" }}
          className="bg-bg border-border-subtle text-fg-muted hover:bg-hover
            shrink-0 border-b px-5 py-2 text-xs transition-colors"
        >
          Waiting for a reply · {stats.unreplied}
        </Link>
      )}

      <ul
        className="divide-border-subtle min-h-0 flex-1 divide-y overflow-y-auto"
      >
        {reviews.map((review) => (
          <li key={review.id} className="space-y-1.5 px-5 py-3">
            {review.comment && (
              <div className="flex justify-between gap-3">
                <p className="line-clamp-2 text-sm">“{review.comment}”</p>
                <Rating rating={review.rating} />
              </div>
            )}
            <div
              className="text-fg-muted flex items-center justify-between gap-3
                text-xs"
            >
              <span className="truncate">
                {toAvatar(review.customer, "Customer").name} ·{" "}
                {relativeDay(review.created_at)}
              </span>
              <span className="flex shrink-0 items-center gap-3">
                {review.reply && (
                  <span className="flex items-center gap-1">
                    <Icon icon={ArrowTurnBackwardIcon} styles="size-3.5" />
                    Replied
                  </span>
                )}
                {!review.comment && <Rating rating={review.rating} />}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Rating({ rating }) {
  return (
    <span
      className="text-fg-muted flex h-5 shrink-0 items-center gap-1 text-xs
        font-semibold tabular-nums"
      aria-label={`${rating} out of 5`}
    >
      <Icon icon={StarIcon} styles="size-3 fill-warning text-warning" />
      {rating}
    </span>
  );
}
