import {
  Loading,
  SearchInput,
  ServerError,
  Toggle,
  ToggleGroup,
} from "@reservations/components";
import { bookingQueries } from "@reservations/tango/api/bookings";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import BookingList from "./-components/BookingList";

export const Route = createFileRoute("/_authenticated/_navigation/bookings/")({
  validateSearch: (search) => {
    let status;

    if (
      search.status === "upcoming" ||
      search.status === "completed" ||
      search.status === "cancelled"
    ) {
      status = search.status;
    } else {
      status = "upcoming";
    }

    return {
      status,
    };
  },
  loaderDeps: ({ search: { status } }) => ({ status }),
  loader: async ({ deps: { status }, context: { queryClient } }) => {
    void queryClient.infiniteQuery(bookingQueries.list(status)).catch(() => {});
    await queryClient.query({
      ...bookingQueries.counts(),
      staleTime: "static",
    });
  },
  pendingComponent: Loading,
  errorComponent: ({ error }) => <ServerError error={error.message} />,
  component: RouteComponent,
});

function RouteComponent() {
  const navigate = Route.useNavigate();
  const { status } = Route.useSearch();
  const [searchText, setSearchText] = useState("");
  const { data: bookingCounts } = useQuery(bookingQueries.counts());

  function statusChangeHandler(s) {
    navigate({
      to: "/bookings",
      search: () => ({ status: s }),
      replace: true,
    });
  }

  return (
    <div className="flex justify-center">
      <div className="flex w-full max-w-xl flex-col justify-center">
        <div className="flex flex-row items-center justify-between pt-4">
          <h1 className="text-xl font-semibold">Bookings</h1>
          <SearchInput
            styles="w-40! md:w-full!"
            searchText={searchText}
            onChange={setSearchText}
          />
        </div>
        <div className="py-5 text-sm">
          <ToggleGroup
            multiple={false}
            value={status}
            onValueChange={statusChangeHandler}
          >
            <Toggle value="upcoming" badgeText={bookingCounts?.upcoming}>
              Upcoming
            </Toggle>
            <Toggle value="completed" badgeText={bookingCounts?.completed}>
              Completed
            </Toggle>
            <Toggle value="cancelled" badgeText={bookingCounts?.cancelled}>
              Cancelled
            </Toggle>
          </ToggleGroup>
        </div>
        <BookingList statusFilter={status} searchText={searchText} />
      </div>
    </div>
  );
}
