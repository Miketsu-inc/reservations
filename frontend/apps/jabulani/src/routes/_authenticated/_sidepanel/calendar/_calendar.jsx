import { ServerError } from "@reservations/components";
import { settingsQueries } from "@reservations/jabulani/api/settings";
import {
  calculateStartEndTime,
  dateStringToLocalDate,
  formatToDateString,
  isDurationValid,
  SCREEN_LG,
} from "@reservations/lib";
import { calendarQueries } from "@reservations/jabulani/api/calendar";
import { teamQueries } from "@reservations/jabulani/api/team";
import { createPermissionChecker, RESOURCES } from "@reservations/jabulani/lib";
import {
  createFileRoute,
  lazyRouteComponent,
  Outlet,
  redirect,
  useRouter,
} from "@tanstack/react-router";
import CalendarSkeleton from "./-components/CalendarSkeleton";
import {
  getCalendarRanges,
  resolveCalendarRange,
} from "./-components/calendarViews";

const Calendar = lazyRouteComponent(() => import("./-components/Calendar"));

function validateDateString(dateStr) {
  return dateStringToLocalDate(dateStr) ? dateStr : undefined;
}

function shiftDates(start, end, direction) {
  const from = dateStringToLocalDate(start);
  const to = dateStringToLocalDate(end);
  const days = Math.round((to - from) / (24 * 60 * 60 * 1000)) * direction;

  from.setDate(from.getDate() + days);
  to.setDate(to.getDate() + days);
  return [formatToDateString(from), formatToDateString(to)];
}

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/calendar/_calendar"
)({
  staticData: { hasCreateButton: true },
  component: CalendarLayout,
  pendingComponent: CalendarSkeleton,
  pendingMs: 0,
  pendingMinMs: 0,
  // Search isn't a loader dependency, since changing it would replace the
  // open calendar with the skeleton.
  shouldReload: true,
  loader: async ({
    location,
    preload,
    abortController,
    context: {
      queryClient,
      authContext: { merchantId, employeeId, permissions },
    },
  }) => {
    const { search } = location;
    const can = createPermissionChecker(permissions, employeeId);

    const [preferences] = await Promise.all([
      queryClient.query({
        ...settingsQueries.preferences(merchantId, employeeId),
        staleTime: Infinity,
      }),
      can.viewAll(RESOURCES.TEAM) &&
        queryClient.query({
          ...teamQueries.active(merchantId),
          staleTime: Infinity,
        }),
      queryClient.query({
        ...settingsQueries.normalizedBusinessHours(merchantId),
        staleTime: Infinity,
      }),
      Calendar.preload?.(),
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

    const loadEvents = (from, to) =>
      queryClient.query({
        ...calendarQueries.events(merchantId, from, to),
        staleTime: Infinity,
      });

    // Not awaited, the calendar opens without its events and handles their
    // errors. The dates next to the shown ones load once those are done.
    loadEvents(start, end)
      .then(
        () =>
          !preload &&
          !abortController.signal.aborted &&
          Promise.all(
            [-1, 1].map((direction) =>
              loadEvents(...shiftDates(start, end, direction))
            )
          )
      )
      .catch(() => {});
  },
  errorComponent: ({ error }) => <ServerError error={error.message} />,
});

function CalendarLayout() {
  const search = Route.useSearch();
  const router = useRouter();

  return (
    <>
      <Calendar router={router} search={search} />
      <Outlet />
    </>
  );
}
