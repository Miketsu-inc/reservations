import { Loading, ServerError } from "@reservations/components";
import { settingsQueries } from "@reservations/jabulani/api/settings";
import {
  calculateStartEndTime,
  dateStringToLocalDate,
  isDurationValid,
  SCREEN_LG,
} from "@reservations/lib";
import { calendarQueries } from "@reservations/jabulani/api/calendar";
import { teamQueries } from "@reservations/jabulani/api/team";
import { createPermissionChecker, RESOURCES } from "@reservations/jabulani/lib";
import {
  createFileRoute,
  Outlet,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import {
  getCalendarRanges,
  resolveCalendarRange,
} from "./-components/calendarViews";

const importCalendar = () => import("./-components/Calendar");
const Calendar = lazy(importCalendar);

function validateDateString(dateStr) {
  return dateStringToLocalDate(dateStr) ? dateStr : undefined;
}

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/calendar/_calendar"
)({
  staticData: { hasCreateButton: true },
  component: CalendarLayout,
  loaderDeps: ({ search }) => search,
  loader: async ({
    deps: search,
    location,
    context: {
      queryClient,
      authContext: { merchantId, employeeId, permissions },
    },
  }) => {
    const can = createPermissionChecker(permissions, employeeId);

    // pre-import the calendar for faster loading
    importCalendar();

    const [preferences] = await Promise.all([
      queryClient.query({
        ...settingsQueries.preferences(merchantId, employeeId),
        staleTime: "static",
      }),
      can.viewAll(RESOURCES.TEAM) &&
        queryClient.query({
          ...teamQueries.active(merchantId),
          staleTime: "static",
        }),
      queryClient.query({
        ...settingsQueries.normalizedBusinessHours(merchantId),
        staleTime: "static",
      }),
    ]);

    const view = resolveCalendarRange(
      getCalendarRanges(can, window.innerWidth < SCREEN_LG),
      search.view,
      preferences?.calendar_view
    );

    let start = validateDateString(search.start);
    let end = validateDateString(search.end);

    if (!start || !end || !isDurationValid(view, start, end)) {
      const calculated = calculateStartEndTime(
        view,
        preferences?.first_day_of_week
      );

      start = calculated.start;
      end = calculated.end;
    }

    if (view !== search.view || start !== search.start || end !== search.end) {
      throw redirect({
        to: location.pathname,
        replace: true,
        search: { view, start, end },
      });
    }

    await queryClient.query({
      ...calendarQueries.events(merchantId, start, end),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function CalendarLayout() {
  const search = Route.useSearch();
  const router = useRouter();

  return (
    <Suspense fallback={<Loading />}>
      <Calendar router={router} search={search} />
      <Outlet />
    </Suspense>
  );
}
