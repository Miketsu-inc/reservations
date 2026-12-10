import { Loading, ServerError } from "@reservations/components";
import { dashboardQueries } from "@reservations/jabulani/api/dashboard";
import { useQuery } from "@tanstack/react-query";
import BookingsList from "./BookingsList";

export default function DashboardBookingsList({
  merchantId,
  view,
  onAccept,
  route,
}) {
  const { data, isLoading, isError, error } = useQuery(
    dashboardQueries.bookings(merchantId, view)
  );

  if (isError) {
    return <ServerError error={error.message} />;
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <BookingsList bookings={data.bookings} onAccept={onAccept} route={route} />
  );
}
