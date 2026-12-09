import {
  ArrowReloadHorizontalIcon,
  Clock01Icon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import {
  Avatar,
  Button,
  Icon,
  Loading,
  ServerError,
} from "@reservations/components";
import { timeStringFromDate } from "@reservations/lib";
import { infiniteQueryOptions, useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

async function fetchBookings(status, limit, cursor) {
  const response = await fetch(
    `/api/v1/users/bookings?status=${status}&limit=${limit}&cursor=${cursor}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
        "content-type": "application/json",
      },
    }
  );

  const result = await response.json();
  if (!response.ok) {
    throw result.error;
  } else {
    return result.data;
  }
}

export function userBookingsInfiniteQueryOptions(status) {
  return infiniteQueryOptions({
    queryKey: ["user-bookings", status],
    queryFn: ({ pageParam }) => fetchBookings(status, 10, pageParam),
    initialPageParam: "",
    getNextPageParam: (lastPage) =>
      lastPage.has_next_page ? lastPage.next_cursor : undefined,
  });
}

export default function BookingList({ statusFilter, searchText }) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isLoading,
    isError,
    error,
  } = useInfiniteQuery(userBookingsInfiniteQueryOptions(statusFilter));

  const filteredBookings =
    data?.pages
      .flatMap((group) => group.bookings)
      .filter((booking) => {
        if (!searchText?.trim()) return true;

        const search = searchText.toLowerCase();
        return (
          booking.service_name?.toLowerCase().includes(search) ||
          booking.merchant_name?.toLowerCase().includes(search)
        );
      }) ?? [];

  if (isError) {
    return <ServerError error={error.message} />;
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <div className="space-y-3">
      {filteredBookings.length === 0 ? (
        <div className="flex justify-center pt-8">
          <p className="text-fg-muted text-sm">
            {searchText?.trim()
              ? "No bookings match your search"
              : `You do not have ${statusFilter} bookings`}
          </p>
        </div>
      ) : (
        <>
          {filteredBookings.map((booking) => (
            <Link
              key={booking.id}
              to="/bookings/$bookingId"
              params={{ bookingId: String(booking.id) }}
              className="block text-inherit no-underline"
            >
              <BookingCard booking={booking} />
            </Link>
          ))}
        </>
      )}
      {hasNextPage && (
        <Button
          styles="px-4 py-2 w-full mt-2 text-sm"
          buttonText="Load more"
          onClick={fetchNextPage}
          disabled={isFetching}
        />
      )}
    </div>
  );
}

function monthNameFromDate(date) {
  return date.toLocaleDateString([], { month: "short" });
}

function BookingCard({ booking }) {
  const fromDate = new Date(booking.from_date);
  const toDate = new Date(booking.to_date);

  const isGroupBooking = booking.booking_type !== "appointment";
  const isRecurring = booking.is_recurring;
  const isBooked = booking.status === "booked";

  return (
    <div
      className="border-border bg-bg-raised shadow-card
        hover:border-border-strong cursor-pointer rounded-xl border"
    >
      <div
        className="border-border-subtle flex flex-row justify-between border-b
          px-4 py-3"
      >
        <div className="flex flex-row gap-3">
          <div
            className="flex shrink-0 flex-col items-center justify-center pt-1"
          >
            <p className="leading-tight font-semibold">{fromDate.getDate()}</p>
            <p className="text-fg-muted text-sm">
              {monthNameFromDate(fromDate)}
            </p>
          </div>
          <div className="flex flex-col items-start justify-center">
            <p className="truncate text-sm sm:text-base">
              {booking.service_name}
            </p>
            <div className="flex flex-row items-center gap-2">
              <Icon icon={Clock01Icon} styles="size-3.5 text-fg-muted" />
              <p className="text-fg-muted text-sm">
                {timeStringFromDate(fromDate)} - {timeStringFromDate(toDate)}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <p className="text-sm">{booking.price}</p>
          {isBooked && (
            <p
              className="bg-warning-subtle text-fg-warning rounded-full px-2
                py-0.5 text-xs"
            >
              booked
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-row items-center justify-between px-3 py-2">
        <div className="flex flex-row items-center gap-2">
          <Avatar
            styles="size-6! text-[10px]! rounded-md!"
            img={booking.merchant_logo_url}
            initials={booking.merchant_name.slice(0, 2)}
          />
          <p className="text-fg-muted truncate text-sm">
            {booking.merchant_name}
          </p>
        </div>
        <div className="flex flex-row items-center gap-2">
          {isGroupBooking && (
            <Pill>
              <Icon icon={UserGroupIcon} styles="size-3.5" />
              <p>Group</p>
            </Pill>
          )}
          {isRecurring && (
            <Pill>
              <Icon icon={ArrowReloadHorizontalIcon} styles="size-3.5" />
              <p>Repeating</p>
            </Pill>
          )}
        </div>
      </div>
    </div>
  );
}

function Pill({ children }) {
  return (
    <div
      className="bg-bg-sunken text-fg-muted flex w-fit flex-row items-center
        gap-1 rounded-md px-1.5 py-0.5 text-xs"
    >
      {children}
    </div>
  );
}
