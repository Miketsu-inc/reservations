import {
  Loading,
  SearchInput,
  ServerError,
  Toggle,
  ToggleGroup,
} from "@reservations/components";
import { bookingQueries } from "@reservations/tango/api/bookings";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import BookingList from "./-components/BookingList";

export const Route = createFileRoute("/_authenticated/_navigation/bookings/")({
  validateSearch: (search) => ({
    status: search.status === "past" ? "past" : "upcoming",
  }),
  loaderDeps: ({ search: { status } }) => ({ status }),
  loader: ({ deps: { status }, context: { queryClient } }) => {
    void queryClient.infiniteQuery(bookingQueries.list(status)).catch(() => {});
  },
  pendingComponent: Loading,
  errorComponent: ({ error }) => <ServerError error={error.message} />,
  component: RouteComponent,
});

function RouteComponent() {
  const navigate = Route.useNavigate();
  const { status } = Route.useSearch();
  const [searchText, setSearchText] = useState("");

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
            <Toggle value="upcoming">Upcoming</Toggle>
            <Toggle value="past">Past</Toggle>
          </ToggleGroup>
        </div>
        <BookingList statusFilter={status} searchText={searchText} />
      </div>
    </div>
  );
}
