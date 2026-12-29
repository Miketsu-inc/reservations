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

const SKELETON_DELAY_MS = 200;
const SKELETON_MIN_MS = 300;

function validateDateString(dateStr) {
  return dateStringToLocalDate(dateStr) ? dateStr : undefined;
}

function loadEvents(queryClient, merchantId, start, end) {
  return queryClient.query({
    ...calendarQueries.events(merchantId, start, end),
    staleTime: Infinity,
  });
}

export const Route = createFileRoute(
  "/_authenticated/_sidepanel/calendar/_calendar"
)({
  staticData: { hasCreateButton: true },
  search: { middlewares: [retainSearchParams(["view", "start", "end"])] },
  component: CalendarLayout,
  pendingComponent: CalendarSkeleton,
  pendingMs: SKELETON_DELAY_MS,
  pendingMinMs: SKELETON_MIN_MS,
  // Using loaderDeps for search, or preloading the open calendar, would replace
  // it with the skeleton.
  shouldReload: ({ preload }) => (preload ? undefined : true),
  // Not in the loader, since a click can reuse a running preload's loader and
  // skip the redirect.
  beforeLoad: async ({ location, context: { queryClient, authContext } }) => {
    const { merchantId, employeeId, permissions } = authContext;
    const { search } = location;
    const isMobile = window.innerWidth < SCREEN_LG;
    const can = createPermissionChecker(permissions, employeeId);

    if (isDurationValid(search.view, search.start, search.end)) {
      loadEvents(queryClient, merchantId, search.start, search.end).catch(
        () => {}
      );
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
  },
  loader: async ({
    location,
    abortController,
    context: { queryClient, authContext },
  }) => {
    const { merchantId } = authContext;
    const { start, end } = location.search;
    const isMobile = window.innerWidth < SCREEN_LG;
    const events = loadEvents(queryClient, merchantId, start, end);

    // Mobile has no hover to preload the next weeks on, so they load here. A tap
    // can reuse its preload, so preloads load them too.
    events
      .then(
        () =>
          isMobile &&
          !abortController.signal.aborted &&
          Promise.all(
            [-1, 1].map((direction) =>
              loadEvents(
                queryClient,
                merchantId,
                ...shiftDates(start, end, direction)
              )
            )
          )
      )
      .catch(() => {});

    // Opens with the events when they're quick, otherwise the calendar takes
    // over from the skeleton and waits for them itself.
    await Promise.race([
      events.catch(() => {}),
      new Promise((resolve) => {
        setTimeout(resolve, SKELETON_DELAY_MS);
      }),
    ]);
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
