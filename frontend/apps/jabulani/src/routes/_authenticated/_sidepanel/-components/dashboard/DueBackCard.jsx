import { RepeatIcon } from "@hugeicons/core-free-icons";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { formatRelativeDate } from "@reservations/lib";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Card,
  CardError,
  CardHeader,
  EmptyState,
  fullName,
  GhostListRows,
  LoadingRows,
  MemberAvatar,
} from "./ui";

function usualGap(days) {
  if (days >= 14) {
    return `every ${Math.round(days / 7)} weeks`;
  }
  return `every ${days} days`;
}

// regulars whose usual gap between visits has passed with nothing booked
export default function DueBackCard({ merchantId, styles }) {
  const { data, isLoading, isError, error } = useQuery(
    dashboardQueries.customersDueBack(merchantId)
  );

  return (
    <Card styles={styles}>
      <CardHeader title="Due back" />
      {isError ? (
        <CardError error={error} />
      ) : isLoading ? (
        <LoadingRows />
      ) : data.length === 0 ? (
        <EmptyState
          preview={<GhostListRows />}
          icon={RepeatIcon}
          title="No one is overdue"
          text="Regulars who usually would have booked again by now show up here, so you can reach out."
        />
      ) : (
        <ul
          className="divide-border-subtle min-h-0 flex-1 divide-y
            overflow-y-auto"
        >
          {data.map((customer) => {
            const name = fullName(customer);
            return (
              <li key={customer.customer_id}>
                <Link
                  to="/customers/$customerId"
                  params={{ customerId: customer.customer_id }}
                  className="hover:bg-hover flex items-center gap-3 px-5 py-2.5
                    transition-colors"
                >
                  <MemberAvatar name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{name}</p>
                    <p className="text-fg-muted truncate text-xs">
                      {customer.last_service_name}{" "}
                      {usualGap(customer.usual_gap_days)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm">
                      {formatRelativeDate(customer.last_visit)}
                    </p>
                    <p className="text-fg-muted text-xs">Last visit</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
