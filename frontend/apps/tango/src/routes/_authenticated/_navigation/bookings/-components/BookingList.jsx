import {
  ArrowReloadHorizontalIcon,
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
import { bookingQueries } from "@reservations/tango/api/bookings";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

export default function BookingList({ statusFilter, searchText }) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isLoading,
    isError,
    error,
  } = useInfiniteQuery(bookingQueries.list(statusFilter));

  const isSearching = Boolean(searchText?.trim());

  const filteredBookings =
    data?.pages
      .flatMap((group) => group.bookings)
      .filter((booking) => {
        if (!isSearching) return true;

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

  if (filteredBookings.length === 0) {
    return <EmptyState statusFilter={statusFilter} isSearching={isSearching} />;
  }

  const showNextUp = statusFilter === "upcoming" && !isSearching;
  const nextUp = showNextUp ? filteredBookings[0] : null;
  const rows = showNextUp ? filteredBookings.slice(1) : filteredBookings;

  return (
    <div className="flex flex-col pb-6">
      {nextUp && <NextBookingCard booking={nextUp} />}
      {nextUp && rows.length > 0 && (
        <h2 className="text-fg-muted pt-7 pb-2.5 text-sm">Later</h2>
      )}
      <ul className="flex flex-col gap-3">
        {rows.map((booking) => (
          <li key={booking.id}>
            <BookingRow booking={booking} />
          </li>
        ))}
      </ul>
      {hasNextPage && (
        <Button
          styles="px-4 py-2 w-full mt-3 text-sm"
          buttonText="Load more"
          onClick={fetchNextPage}
          disabled={isFetching}
        />
      )}
    </div>
  );
}

function EmptyState({ statusFilter, isSearching }) {
  if (isSearching) {
    return (
      <p className="text-fg-muted pt-8 text-center text-sm">
        No bookings match your search
      </p>
    );
  }

  if (statusFilter === "past") {
    return (
      <p className="text-fg-muted pt-8 text-center text-sm">
        Finished and cancelled bookings will show up here
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 pt-8">
      <p className="text-fg-muted text-sm">You have no upcoming bookings</p>
      <Link to="/home">
        <Button buttonText="Find a place to book" styles="px-4 py-2 text-sm" />
      </Link>
    </div>
  );
}

function relativeDayName(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);

  // rounding accounts for daylight saving
  const diffDays = Math.round((day - today) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays === -1) return "Yesterday";
  return null;
}

function shortDate(date) {
  return date.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

function dayAndMonth(date) {
  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

function timeRange(booking) {
  return `${timeStringFromDate(new Date(booking.from_date))} - ${timeStringFromDate(new Date(booking.to_date))}`;
}

function displayStatus(booking) {
  if (
    booking.status === "cancelled" ||
    booking.participant_status === "cancelled"
  ) {
    return "cancelled";
  }
  if (booking.participant_status === "no-show") return "no-show";
  return booking.participant_status;
}

function BookingImage({ booking, styles }) {
  if (booking.image_url) {
    return (
      <img
        className={`${styles} object-cover`}
        src={booking.image_url}
        alt=""
      />
    );
  }

  return (
    <div
      className={`${styles} bg-bg-sunken text-fg-muted flex items-center
        justify-center font-semibold`}
    >
      {booking.merchant_name.slice(0, 2).toUpperCase()}
    </div>
  );
}

function NextBookingCard({ booking }) {
  const fromDate = new Date(booking.from_date);
  const relativeDay = relativeDayName(fromDate);

  return (
    <Link
      to="/bookings/$bookingId"
      params={{ bookingId: String(booking.id) }}
      className="border-border bg-bg-raised shadow-card
        hover:border-border-strong focus-visible:outline-primary block
        overflow-hidden rounded-2xl border text-inherit no-underline
        focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <div className="relative h-40 sm:h-48">
        <BookingImage booking={booking} styles="size-full text-4xl" />
        <div
          className="pointer-events-none absolute inset-0 bg-linear-to-t
            from-black/25 via-black/10 to-transparent dark:from-black/55"
        />
        <span
          className="absolute right-4 bottom-3 left-4 truncate text-2xl
            font-medium text-white drop-shadow-sm dark:text-white/80"
        >
          {booking.merchant_name}
        </span>
      </div>

      <div className="flex flex-col gap-1 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-fg-muted text-sm">
            {relativeDay
              ? `${relativeDay}, ${dayAndMonth(fromDate)}`
              : shortDate(fromDate)}
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <BookingTypeIcons booking={booking} />
          </div>
        </div>
        <span className="text-2xl font-medium">{timeRange(booking)}</span>
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-fg-muted truncate">{booking.service_name}</span>
          <span className="shrink-0">{booking.price}</span>
        </div>
      </div>
    </Link>
  );
}

function BookingRow({ booking }) {
  const fromDate = new Date(booking.from_date);
  const status = displayStatus(booking);
  const isCancelled = status === "cancelled" || status === "no-show";

  return (
    <Link
      to="/bookings/$bookingId"
      params={{ bookingId: String(booking.id) }}
      className={`border-border bg-bg-raised shadow-card
        hover:border-border-strong focus-visible:outline-primary flex
        overflow-hidden rounded-2xl border text-inherit no-underline
        focus-visible:outline-2 focus-visible:outline-offset-2
        ${isCancelled ? "opacity-55" : ""}`}
    >
      <BookingImage booking={booking} styles="w-24 shrink-0 text-lg sm:w-28" />

      <div
        className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-3
          pt-2.5 pb-3 leading-5"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate font-medium">{booking.service_name}</span>
          <span
            className={`shrink-0 text-sm ${isCancelled ? "line-through" : ""}`}
          >
            {booking.price}
          </span>
        </div>

        <span className="text-fg-muted truncate text-sm">
          {`${relativeDayName(fromDate) ?? dayAndMonth(fromDate)}, ${timeStringFromDate(fromDate)}`}
        </span>

        <div className="flex items-center justify-between gap-3">
          <div
            className="text-fg-muted mt-1.5 flex min-w-0 items-center gap-2
              text-sm"
          >
            <Avatar
              styles="size-5! text-[9px]! rounded-md! shrink-0"
              img={booking.merchant_logo_url}
              initials={booking.merchant_name.slice(0, 2)}
            />
            <span className="truncate">{booking.merchant_name}</span>
          </div>

          <BookingTypeIcons booking={booking} />
        </div>
      </div>
    </Link>
  );
}

function BookingTypeIcons({ booking }) {
  const isGroupBooking = booking.booking_type !== "appointment";

  if (!isGroupBooking && !booking.is_recurring) return null;

  return (
    <div className="text-fg-muted flex shrink-0 items-center gap-2">
      {isGroupBooking && (
        <span title="Group booking" className="flex">
          <Icon icon={UserGroupIcon} styles="size-4" />
        </span>
      )}
      {booking.is_recurring && (
        <span title="Repeating" className="flex">
          <Icon icon={ArrowReloadHorizontalIcon} styles="size-4" />
        </span>
      )}
    </div>
  );
}
