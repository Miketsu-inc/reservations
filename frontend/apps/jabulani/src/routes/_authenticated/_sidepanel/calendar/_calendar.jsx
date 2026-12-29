import { ServerError } from "@reservations/components";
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
  lazyRouteComponent,
  Outlet,
  redirect,
  retainSearchParams,
  useRouter,
} from "@tanstack/react-router";
import CalendarSkeleton from "./-components/CalendarSkeleton";
import {
  getCalendarRanges,
  resolveCalendarRange,
  shiftDates,
} from "./-components/calendarViews";

const Calendar = lazyRouteComponent(() => import("./-components/Calendar"));

function validateDateString(dateStr) {
  return dateStringToLocalDate(dateStr) ? dateStr : undefined;
}

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/calendar/_calendar"
)({
  staticData: { hasCreateButton: true },
  // Links to the calendar keep the dates it already shows.
  search: { middlewares: [retainSearchParams(["view", "start", "end"])] },
  component: CalendarLayout,
  pendingComponent: CalendarSkeleton,
  pendingMs: 0,
  pendingMinMs: 0,
  // Search isn't a loader dependency, since changing it would replace the
  // open calendar with the skeleton. So does preloading it while it's open,
  // which the default of undefined skips.
  shouldReload: ({ preload }) => (preload ? undefined : true),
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
    const isMobile = window.innerWidth < SCREEN_LG;
    const can = createPermissionChecker(permissions, employeeId);

    const loadEvents = (from, to) =>
      queryClient.query({
        ...calendarQueries.events(merchantId, from, to),
        staleTime: Infinity,
      });

    // Doesn't wait for the preferences when the URL already has the dates.
    if (isDurationValid(search.view, search.start, search.end)) {
      loadEvents(search.start, search.end).catch(() => {});
    }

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
      getCalendarRanges(can, isMobile),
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

    // Not awaited, the calendar opens without its events and handles their
    // errors. Swiping gives no hint like hovering does, so on mobile the
    // weeks next to it load too.
    loadEvents(start, end)
      .then(
        () =>
          isMobile &&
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
