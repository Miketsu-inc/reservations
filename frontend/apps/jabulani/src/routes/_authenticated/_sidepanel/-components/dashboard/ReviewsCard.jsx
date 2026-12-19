import { StarIcon } from "@hugeicons/core-free-icons";
import { reviewQueries } from "@reservations/jabulani/api/reviews";
import { formatRelativeDate } from "@reservations/lib";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Card,
  CardError,
  CardHeader,
  EmptyState,
  fullName,
  GHOST_ROWS,
  GhostLine,
  HeaderLink,
  LoadingRows,
  Stars,
} from "./ui";

const LATEST_LIMIT = 6;

// "Today" reads oddly mid-sentence, the other forms already fit
const relativeDay = (date) =>
  formatRelativeDate(date).replace(/^(Today|Yesterday)$/, (word) =>
    word.toLowerCase()
  );

export const reviewsListFilters = { limit: LATEST_LIMIT };

function GhostReviewRows() {
  return GHOST_ROWS.map((row) => (
    <div
      key={row}
      className="border-border-subtle space-y-2 border-b px-5 py-4"
    >
      <div className="flex items-center justify-between">
        <GhostLine width={`${5 + (row % 3)}rem`} />
        <Stars rating={0} size="size-3" />
      </div>
      <GhostLine width="90%" />
      <GhostLine width={`${50 + ((row * 11) % 30)}%`} />
    </div>
  ));
}

export default function ReviewsCard({ merchantId, counts, styles }) {
  const stats = useQuery(reviewQueries.stats(merchantId));
  const latest = useInfiniteQuery(
    reviewQueries.list(merchantId, reviewsListFilters)
  );

  return (
    <Card styles={styles}>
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
        <LoadingRows />
      ) : stats.data.total_reviews === 0 ? (
        <EmptyState
          preview={<GhostReviewRows />}
          icon={StarIcon}
          title="No reviews yet"
          text="Customers can rate their visit after the appointment. Their ratings and comments land here."
        />
      ) : (
        <ReviewsBody
          stats={stats.data}
          counts={counts}
          reviews={latest.data.pages[0]?.reviews ?? []}
        />
      )}
    </Card>
  );
}

function ReviewsBody({ stats, counts, reviews }) {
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
        className="border-border-subtle flex shrink-0 items-center gap-6
          border-b px-5 py-4"
      >
        <div className="shrink-0">
          <p
            className="text-3xl leading-none font-semibold tracking-tight
              tabular-nums"
          >
            {stats.average_rating.toFixed(1)}
          </p>
          <div className="mt-2">
            <Stars rating={stats.average_rating} />
          </div>
          <p className="text-fg-muted mt-1.5 text-xs whitespace-nowrap">
            {stats.total_reviews}{" "}
            {stats.total_reviews === 1 ? "review" : "reviews"}
            {counts ? `, ${counts.new} new` : ""}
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

      {counts?.unreplied > 0 && (
        <Link
          to="/customers/reviews"
          search={{ reply: "unreplied" }}
          className="bg-bg border-border-subtle hover:bg-hover flex shrink-0
            items-center justify-between gap-3 border-b px-5 py-2.5 text-sm
            transition-colors"
        >
          <span className="flex items-center gap-2">
            <span className="bg-warning size-2 rounded-full" />
            {counts.unreplied}{" "}
            {counts.unreplied === 1 ? "review is" : "reviews are"} waiting for a
            reply
          </span>
          <span className="text-fg-primary text-xs font-medium">Reply</span>
        </Link>
      )}

      <ul
        className="divide-border-subtle min-h-0 flex-1 divide-y overflow-y-auto"
      >
        {reviews.map((review) => (
          <li key={review.id} className="px-5 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium">
                  {fullName(review.customer) || "Customer"}
                </span>
                {!review.reply && (
                  <span
                    className="bg-warning-subtle text-fg-warning shrink-0
                      rounded px-1.5 py-0.5 text-[11px] font-medium"
                  >
                    Needs reply
                  </span>
                )}
              </p>
              <Stars rating={review.rating} size="size-3" />
            </div>
            {review.comment && (
              <p className="text-fg-muted mt-1 line-clamp-2 text-sm">
                {review.comment}
              </p>
            )}
            <p className="text-fg-muted mt-1.5 truncate text-xs">
              {review.service_name}
              {review.employee?.first_name
                ? ` with ${review.employee.first_name}`
                : ""}
              , {relativeDay(review.created_at)}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
