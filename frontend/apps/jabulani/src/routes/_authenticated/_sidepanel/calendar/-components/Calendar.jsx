import { Calendar as FullCalendar } from "@fullcalendar/react";
import interactionPlugin from "@fullcalendar/react/interaction";
import listPlugin from "@fullcalendar/react/list";
import { ServerError } from "@reservations/components";
import { calendarQueries } from "@reservations/jabulani/api/calendar";
import { settingsQueries } from "@reservations/jabulani/api/settings";
import { teamQueries } from "@reservations/jabulani/api/team";
import { RESOURCES, useAuth } from "@reservations/jabulani/lib";
import {
  dateStringToLocalDate,
  formatToDateString,
  useWindowSize,
} from "@reservations/lib";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  useSuspenseQueries,
} from "@tanstack/react-query";
import { useParams, useRouterState } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import AgendaEmptyState from "./AgendaEmptyState";
import AgendaEventContent from "./AgendaEventContent";
import AgendaToolbar from "./AgendaToolbar";
import CalendarEventContent from "./CalendarEventContent";
import CalendarEventPreview from "./CalendarEventPreview";
import {
  applyDroppedEmployee,
  formatBlockedTimes,
  formatBookings,
  formatEmptyDays,
  formatResources,
  transformBusinessHours,
} from "./calendarEvents";
import { DayHeader, ListDayHeader, ResourceHeader } from "./CalendarHeaders";
import CalendarMemberFilter, { UNASSIGNED_ID } from "./CalendarMemberFilter";
import { observeCurrentTime, whenLayoutSettles } from "./calendarScroll";
import CalendarSidePanel from "./CalendarSidePanel";
import { AgendaListSkeleton, TimeGridSkeleton } from "./CalendarSkeleton";
import calendarTheme from "./calendarTheme";
import CalendarToolbar, { formatCalendarTitle } from "./CalendarToolbar";
import {
  getCalendarRange,
  getCalendarRanges,
  getCalendarView,
  hasTeamColumns,
  resolveCalendarRange,
  shiftDates,
  timeGridDayCounts,
  timeGridViews,
} from "./calendarViews";
import CreateMenu, { CalendarCreateMenu } from "./CreateMenu";
import ResourceTimeGridPlugin from "./ResourceTimeGridPlugin";
import useAgendaDay from "./useAgendaDay";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/breezy/theme.css";

// shared array keeps the useMemo's stable.
const NO_TEAM_MEMBERS = [];

// Long enough to skip the events the pointer only passes over.
const EVENT_PRELOAD_DELAY_MS = 80;

const defaultSidePanelState = {
  isOpen: false,
  type: null,
  data: null,
  initialStart: null,
  initialEmployeeId: null,
  initialAllDay: false,
  bookingId: null,
  panelKey: null,
};

function createBookingPanelState(bookingId, event = null) {
  return {
    isOpen: true,
    type: "edit-booking",
    data: event,
    initialStart: null,
    initialEmployeeId: null,
    initialAllDay: false,
    bookingId,
    panelKey: `edit-booking:${bookingId}`,
  };
}

function getCalendarCreateStart(date) {
  const now = new Date();
  const calendarDate = new Date(date);

  calendarDate.setHours(now.getHours(), now.getMinutes(), 0, 0);
  return calendarDate < now ? now : calendarDate;
}

function getInitialCalendarDate(search) {
  return dateStringToLocalDate(search.start) ?? new Date();
}

export default function Calendar({ router, search }) {
  const { bookingId } = useParams({ strict: false });
  const [sidePanelState, setSidePanelState] = useState(() =>
    bookingId ? createBookingPanelState(bookingId) : defaultSidePanelState
  );
  const [visibleDates, setVisibleDates] = useState(null);
  // FullCalendar measures its columns over the first few frames, and they
  // shift until it's done.
  const [isLayoutSettled, setIsLayoutSettled] = useState(false);
  const [createSelection, setCreateSelection] = useState(null);

  // Keep the old booking only when the route disappears, so its panel can
  // animate out before the transition callback clears it.
  if (bookingId && sidePanelState.bookingId !== bookingId) {
    setSidePanelState(createBookingPanelState(bookingId));
  }

  const isPanelActive = sidePanelState.bookingId
    ? Boolean(bookingId)
    : sidePanelState.isOpen;

  const { merchantId, employeeId, can } = useAuth();
  const canViewTeam = can.viewAll(RESOURCES.TEAM);
  const {
    data: events = { bookings: [], blocked_times: [] },
    isLoadingError,
    error,
    isPending,
    isPlaceholderData,
  } = useQuery({
    ...calendarQueries.events(merchantId, search.start, search.end),
    placeholderData: keepPreviousData,
    // new events would undo a drag that isn't saved in the panel yet
    refetchInterval: isPanelActive ? false : 60 * 1000,
  });
  // Search only changes once the navigation is done, which can wait for a
  // request, while the calendar already shows the new dates.
  const nextSearch = useRouterState({
    select: ({ location }) => location.search,
    structuralSharing: true,
  });
  const isChangingDates =
    Boolean(nextSearch.start) &&
    (nextSearch.start !== search.start || nextSearch.view !== search.view);
  const isLoadingEvents = isPending || isPlaceholderData || isChangingDates;
  const { data: selectedBooking } = useQuery({
    ...calendarQueries.booking(merchantId, sidePanelState.bookingId),
    enabled: Boolean(sidePanelState.bookingId),
  });
  const [{ data: preferences }, { data: businessHours }, teamQuery] =
    useSuspenseQueries({
      queries: [
        settingsQueries.preferences(merchantId, employeeId),
        settingsQueries.normalizedBusinessHours(merchantId),
        ...(canViewTeam ? [teamQueries.active(merchantId)] : []),
      ],
    });
  const teamMembers = teamQuery?.data ?? NO_TEAM_MEMBERS;
  // null shows everyone
  const [memberFilter, setMemberFilter] = useState(null);
  // Kept in state rather than read from the URL, so the resources update in
  // the same render as the view instead of after the navigation.
  const [selectedRange, setSelectedRange] = useState(search.view);

  const { isWindowSmall } = useWindowSize();
  const calendarRanges = getCalendarRanges(can, isWindowSmall);
  const calendarRef = useRef();
  const calendarScrollRef = useRef();
  const dragRevertRef = useRef(null);
  const isDraggingRef = useRef(false);
  const eventPreloadRef = useRef(null);
  const queryClient = useQueryClient();
  const { agendaDay, selectDay, changeWeek, scrollToPinnedDay, listProps } =
    useAgendaDay(search, calendarRef);

  const memberIds = useMemo(
    () =>
      new Set(
        canViewTeam ? teamMembers.map((member) => member.id) : [employeeId]
      ),
    [canViewTeam, employeeId, teamMembers]
  );

  const allEvents = useMemo(
    () => [
      ...formatBookings(events.bookings),
      ...formatBlockedTimes(events.blocked_times, can),
    ],
    [can, events.bookings, events.blocked_times]
  );

  const hasUnassigned =
    canViewTeam && allEvents.some((event) => event.extendedProps.is_unassigned);

  const filterOptionIds = useMemo(
    () => (hasUnassigned ? [...memberIds, UNASSIGNED_ID] : [...memberIds]),
    [hasUnassigned, memberIds]
  );

  // Drops members that have since left the team, and unassigned once the
  // shown dates have none.
  const filteredIds = useMemo(() => {
    if (!memberFilter) return null;

    const ids = filterOptionIds.filter((id) => memberFilter.includes(id));
    return ids.length > 0 ? ids : null;
  }, [memberFilter, filterOptionIds]);

  const membersById = useMemo(
    () =>
      filterOptionIds.length > 1
        ? new Map(teamMembers.map((member) => [member.id, member]))
        : null,
    [filterOptionIds, teamMembers]
  );

  const selectedIds = filteredIds ?? filterOptionIds;

  const calendarEvents = useMemo(() => {
    if (!filteredIds) return allEvents;

    const filter = new Set(filteredIds);
    return allEvents.filter((event) =>
      event.resourceIds.some((id) => filter.has(id))
    );
  }, [filteredIds, allEvents]);

  const calendarRange = resolveCalendarRange(
    calendarRanges,
    selectedRange,
    preferences.calendar_view
  );
  const resolvedView = getCalendarView(calendarRange);
  const isAgenda = calendarRange === "agenda";

  const shownEvents = useMemo(() => {
    if (!isAgenda || isLoadingEvents || calendarEvents.length === 0) {
      return calendarEvents;
    }

    return [
      ...calendarEvents,
      ...formatEmptyDays(calendarEvents, search.start),
    ];
  }, [calendarEvents, isAgenda, isLoadingEvents, search.start]);

  const showTeamColumns =
    hasTeamColumns(calendarRange) && selectedIds.length > 1;

  // Without resources the time grid merges everyone into one column per day.
  const resources = useMemo(() => {
    if (!showTeamColumns) return [];

    const selected = new Set(selectedIds);
    return formatResources(
      teamMembers.filter((member) => selected.has(member.id)),
      selected.has(UNASSIGNED_ID)
    );
  }, [showTeamColumns, teamMembers, selectedIds]);

  const selectedBookingEvent = useMemo(() => {
    if (!selectedBooking) return null;

    const event = formatBookings([selectedBooking])[0];
    return {
      ...event,
      start: new Date(event.start),
      end: new Date(event.end),
    };
  }, [selectedBooking]);

  const panelData = sidePanelState.bookingId
    ? (sidePanelState.data ?? selectedBookingEvent)
    : sidePanelState.data;

  const isPanelOpen = sidePanelState.bookingId
    ? Boolean(bookingId && panelData)
    : sidePanelState.isOpen;

  const panelType =
    sidePanelState.type === "edit-booking" && !panelData
      ? null
      : sidePanelState.type;

  const closeCreateMenu = useCallback(() => {
    setCreateSelection(null);
  }, []);

  function openSidePanel(
    type,
    data,
    id,
    {
      revert = null,
      initialStart = null,
      initialEmployeeId = null,
      initialAllDay = false,
    } = {}
  ) {
    dragRevertRef.current = revert;
    setCreateSelection(null);

    setSidePanelState({
      isOpen: true,
      type,
      data,
      initialStart,
      initialEmployeeId,
      initialAllDay,
      bookingId: null,
      panelKey: `${type}:${id}`,
    });
  }

  function openBookingSidePanel(event, revert = null) {
    dragRevertRef.current = revert;
    setCreateSelection(null);

    // Without a drag the panel is filled from the route's booking, the
    // calendar's copy can be older.
    if (revert) setSidePanelState(createBookingPanelState(event.id, event));

    router.navigate({
      to: "/calendar/bookings/$bookingId",
      params: { bookingId: event.id },
      search,
    });
  }

  function openSidePanelAtTime(
    type,
    { start, employeeId = null, allDay = false } = {}
  ) {
    const initialStart =
      start ??
      getCalendarCreateStart(
        isAgenda
          ? dateStringToLocalDate(agendaDay)
          : calendarRef.current.getApi().getDate()
      );

    openSidePanel(type, null, initialStart.toISOString(), {
      initialStart,
      initialEmployeeId: employeeId,
      initialAllDay: allDay,
    });
  }

  function closeSidePanel() {
    dragRevertRef.current?.();
    dragRevertRef.current = null;

    if (sidePanelState.bookingId) {
      router.navigate({ to: "/calendar", search });
      return;
    }

    setSidePanelState((prev) => ({
      ...prev,
      isOpen: false,
    }));
  }

  function saveSidePanel() {
    dragRevertRef.current = null;

    if (sidePanelState.bookingId) {
      router.navigate({ to: "/calendar", search });
      return;
    }

    setSidePanelState((prev) => ({
      ...prev,
      isOpen: false,
    }));
  }

  function finishSidePanelClose() {
    if (sidePanelState.bookingId) {
      dragRevertRef.current?.();
      dragRevertRef.current = null;
    }

    setSidePanelState(defaultSidePanelState);
  }

  function datesChangedHandler({ view }) {
    calendarScrollRef.current?.center();

    const lastDay = new Date(view.currentEnd);
    lastDay.setDate(lastDay.getDate() - 1);
    setVisibleDates({
      title: formatCalendarTitle(view.currentStart, lastDay),
      range: { from: view.currentStart, to: lastDay },
      buttons: view.calendar.getButtonState(),
    });

    const range = getCalendarRange(view.type);
    const start = formatToDateString(view.activeStart);
    const end = formatToDateString(view.activeEnd);
    changeWeek(start, end);

    if (range === search.view && start === search.start && end === search.end) {
      return;
    }

    router.navigate({
      to: "/calendar",
      search: (prev) => ({ ...prev, view: range, start, end }),
      replace: true,
    });
  }

  function todayButtonHandler() {
    const api = calendarRef.current.getApi();
    // Keeps the current range when it already shows today, instead of moving
    // the 2 days view to start today.
    if (api.getButtonState().today.isDisabled) return;

    api.today();
  }

  function changeViewHandler(view) {
    const api = calendarRef.current.getApi();

    if (view === api.view.type) return;

    const now = new Date();
    const showsToday = api.view.activeStart <= now && now < api.view.activeEnd;
    api.changeView(view, showsToday ? now : api.view.currentStart);
  }

  const syncCalendarView = useEffectEvent(() => {
    changeViewHandler(resolvedView);
  });

  useEffect(() => {
    syncCalendarView();
  }, [resolvedView]);

  // The calendar changes the URL itself, except when going back or forward, or
  // when an opened booking turns out to be on other dates.
  const followSearch = useEffectEvent(() => {
    const api = calendarRef.current?.getApi();
    if (!api || isChangingDates) return;

    const { type, activeStart } = api.view;
    const view = getCalendarView(search.view);
    if (type === view && formatToDateString(activeStart) === search.start) {
      return;
    }

    setSelectedRange(search.view);
    api.changeView(view, search.start);
  });

  useEffect(() => {
    followSearch();
  }, [search.view, search.start]);

  function preloadDates(direction) {
    const { activeStart, activeEnd } = calendarRef.current.getApi().view;
    const [start, end] = shiftDates(
      formatToDateString(activeStart),
      formatToDateString(activeEnd),
      direction
    );

    queryClient
      .query(calendarQueries.events(merchantId, start, end))
      .catch(() => {});
  }

  function moveHandler(direction) {
    const api = calendarRef.current.getApi();
    if (direction === 1) api.next();
    else api.prev();

    // The pointer is still on the button, so the next click is likely too.
    preloadDates(direction);
  }

  function preloadEvent({ event }) {
    if (event.extendedProps.type === "blocked" || isDraggingRef.current) return;

    clearTimeout(eventPreloadRef.current);
    eventPreloadRef.current = setTimeout(() => {
      queryClient
        .query(calendarQueries.booking(merchantId, event.id))
        .catch(() => {});
    }, EVENT_PRELOAD_DELAY_MS);
  }

  function changeRangeHandler(range) {
    setSelectedRange(range);
    changeViewHandler(getCalendarView(range));
  }

  function changeMembersHandler(ids) {
    setMemberFilter(ids.length === filterOptionIds.length ? null : ids);
  }

  function changeDateHandler(date) {
    calendarRef.current.getApi().gotoDate(formatToDateString(date));
  }

  if (isLoadingError) {
    return <ServerError error={error.message} />;
  }

  const isAgendaEmpty =
    isAgenda && !isLoadingEvents && calendarEvents.length === 0;
  const isFilteredEmpty = isAgendaEmpty && allEvents.length > 0;
  const isAgendaCovered = isAgenda && (isLoadingEvents || isAgendaEmpty);
  const isGridCovered = !isAgenda && !isLayoutSettled;

  const toolbarActions = (
    <>
      {canViewTeam && (
        <CalendarMemberFilter
          members={teamMembers}
          selectedIds={selectedIds}
          showUnassigned={hasUnassigned}
          onChange={changeMembersHandler}
          currentEmployeeId={employeeId}
        />
      )}
      <CreateMenu
        onCreateBlockedTime={() => openSidePanelAtTime("blocked-time")}
        onCreateBooking={() => openSidePanelAtTime("new-booking")}
      />
    </>
  );

  return (
    // runs on under the bottom bar instead of stopping above it
    <div
      className="flex min-h-0 flex-1 flex-col px-4 pt-4
        max-lg:-mb-(--bottom-nav-space)"
    >
      <CalendarSidePanel
        isOpen={isPanelOpen}
        type={panelType}
        data={panelData}
        initialStart={sidePanelState.initialStart}
        initialEmployeeId={sidePanelState.initialEmployeeId}
        initialAllDay={sidePanelState.initialAllDay}
        panelKey={sidePanelState.panelKey}
        onClose={closeSidePanel}
        onTransitionEnd={finishSidePanelClose}
        onSave={saveSidePanel}
        preferences={preferences}
      />
      {createSelection && (
        <CalendarCreateMenu
          selection={createSelection}
          onClose={closeCreateMenu}
          onCreateBlockedTime={() =>
            openSidePanelAtTime("blocked-time", createSelection)
          }
          onCreateBooking={() =>
            openSidePanelAtTime("new-booking", {
              ...createSelection,
              start: createSelection.allDay
                ? getCalendarCreateStart(createSelection.start)
                : createSelection.start,
            })
          }
        />
      )}
      {isAgenda ? (
        <AgendaToolbar
          activeDay={agendaDay}
          firstDayOfWeek={preferences.first_day_of_week}
          onSelectDay={selectDay}
          onWeekChange={changeDateHandler}
        >
          {toolbarActions}
        </AgendaToolbar>
      ) : (
        <CalendarToolbar
          visibleDates={visibleDates}
          isLoading={isLoadingEvents}
          firstDayOfWeek={preferences.first_day_of_week}
          onSelectDate={changeDateHandler}
          onPrev={() => moveHandler(-1)}
          onToday={todayButtonHandler}
          onNext={() => moveHandler(1)}
          onPreload={preloadDates}
          ranges={calendarRanges}
          range={calendarRange}
          onRangeChange={changeRangeHandler}
        >
          {toolbarActions}
        </CalendarToolbar>
      )}
      <div
        className="relative min-h-0 w-full flex-1 overflow-hidden"
        {...(isAgenda && listProps)}
      >
        {(isAgendaCovered || isGridCovered) && (
          <div className="absolute inset-0 overflow-hidden">
            {isGridCovered ? (
              <TimeGridSkeleton
                dayCount={timeGridDayCounts[calendarRange]}
                resourceCount={resources.length}
              />
            ) : isLoadingEvents ? (
              <AgendaListSkeleton />
            ) : (
              <AgendaEmptyState
                isFiltered={isFilteredEmpty}
                onShowEveryone={() => setMemberFilter(null)}
              />
            )}
          </div>
        )}
        <FullCalendar
          ref={calendarRef}
          plugins={[
            calendarTheme,
            interactionPlugin,
            ResourceTimeGridPlugin,
            listPlugin,
          ]}
          resources={resources}
          resourceOrder="isUnassigned,title"
          resourceDayHeaderContent={(info) => (
            <ResourceHeader resource={info.resource} />
          )}
          locale={navigator.language}
          editable={true}
          eventDurationEditable={true}
          selectable={true}
          initialView={resolvedView}
          initialDate={getInitialCalendarDate(search)}
          height="100%"
          className={`${isAgenda ? "bg-transparent!" : ""}
            ${isAgendaCovered || isGridCovered ? "invisible" : ""}`}
          headerToolbar={false}
          prevHint={(unit) => `Previous ${unit || "2 days"}`}
          nextHint={(unit) => `Next ${unit || "2 days"}`}
          viewDidMount={(info) => {
            calendarScrollRef.current = observeCurrentTime(info);
            whenLayoutSettles(info.el, () => setIsLayoutSettled(true));
          }}
          viewWillUnmount={() => {
            calendarScrollRef.current?.disconnect();
            calendarScrollRef.current = null;
          }}
          events={shownEvents}
          blockEventClass="calendar-event bg-(--fc-event-color)!"
          blockEventInnerClass="text-(--fc-event-contrast-color)!"
          eventContent={(eventInfo) => (
            <CalendarEventPreview
              event={eventInfo.event}
              timeFormat={preferences.time_format}
              canOpen={() =>
                !eventInfo.isMirror &&
                !eventInfo.isDragging &&
                !isDraggingRef.current
              }
            >
              <CalendarEventContent eventInfo={eventInfo} />
            </CalendarEventPreview>
          )}
          datesSet={datesChangedHandler}
          eventMouseEnter={preloadEvent}
          eventMouseLeave={() => clearTimeout(eventPreloadRef.current)}
          eventClick={(e) => {
            const type = e.event.extendedProps.type;

            if (type === "blocked") {
              openSidePanel("blocked-time", e.event, e.event.id);
              return;
            }

            openBookingSidePanel(e.event);
          }}
          dateClick={(info) => {
            // The all-day row stays clickable until the day is over.
            const end = new Date(info.date);
            if (info.allDay) end.setDate(end.getDate() + 1);

            if (
              !timeGridViews.has(info.view.type) ||
              end.getTime() < Date.now()
            ) {
              return;
            }

            setCreateSelection({
              start: info.date,
              allDay: info.allDay,
              employeeId:
                info.resource && info.resource.id !== UNASSIGNED_ID
                  ? Number(info.resource.id)
                  : null,
              x: info.jsEvent.clientX,
              y: info.jsEvent.clientY,
            });
          }}
          firstDay={preferences.first_day_of_week === "Monday" ? "1" : "0"}
          slotHeaderFormat={{
            hour: "numeric",
            minute: "numeric",
            hour12: preferences.time_format === "12-hour",
          }}
          slotDuration={preferences.time_frequency}
          nowIndicator={true}
          allDaySlot={true}
          displayEventEnd={false}
          snapDuration={{ minutes: 5 }}
          eventDragStart={() => {
            isDraggingRef.current = true;
          }}
          eventDragStop={() => {
            isDraggingRef.current = false;
          }}
          eventDrop={(e) => {
            applyDroppedEmployee(e);
            const type = e.event.extendedProps.type;

            if (type === "blocked") {
              openSidePanel("blocked-time", e.event, e.event.id, {
                revert: e.revert,
              });
              return;
            }

            openBookingSidePanel(e.event, e.revert);
          }}
          eventResizeStart={() => {
            isDraggingRef.current = true;
          }}
          eventResizeStop={() => {
            isDraggingRef.current = false;
          }}
          eventResize={(e) => {
            const midnight = new Date(e.event.start);
            midnight.setHours(24, 0, 0, 0);
            if (e.event.end > midnight) e.event.setEnd(midnight);

            openSidePanel("blocked-time", e.event, e.event.id, {
              revert: e.revert,
            });
          }}
          eventAllow={(dropInfo, draggedEvent) =>
            dropInfo.start.getTime() >= Date.now() &&
            // Nothing can be dropped on to the unassigned column.
            (dropInfo.resource?.id !== UNASSIGNED_ID ||
              draggedEvent.extendedProps.is_unassigned)
          }
          dayHeaderFormat={{
            weekday: "short",
            day: "numeric",
            omitCommas: true,
          }}
          dayHeaderContent={(info) => <DayHeader info={info} />}
          eventTimeFormat={{
            hour: "2-digit",
            minute: "2-digit",
            hour12: preferences.time_format === "12-hour",
          }}
          views={{
            resourceTimeGrid2Day: {
              type: "resourceTimeGrid",
              duration: { days: 2 },
            },
            listWeek: {
              eventContent: (eventInfo) => (
                <AgendaEventContent
                  eventInfo={eventInfo}
                  membersById={membersById}
                  timeFormat={preferences.time_format}
                />
              ),
              borderless: true,
              // AgendaEmptyState is shown instead
              noEventsClass: "hidden",
              listDayFormat: {
                weekday: "long",
                month: "short",
                day: "numeric",
              },
              listDayHeaderContent: (info) => <ListDayHeader info={info} />,
              listDayHeaderDidMount: ({ el }) => scrollToPinnedDay(el),
              listDaysClass: "flex flex-col gap-3 pb-20",
              listDayClass: "flex flex-col has-data-empty-day:opacity-50",
              listDayHeaderClass: "bg-bg z-10 pt-1 pb-2",
              // FullCalendar always renders a second date line, so hide it.
              listDayHeaderInnerClass: (info) =>
                info.level ? "hidden" : "flex items-baseline gap-2",
              listDayBodyClass:
                "flex flex-col gap-2 has-data-empty-day:hidden!",
              listItemEventClass: `relative flex cursor-pointer overflow-hidden
                rounded-xl border border-border bg-bg-raised py-3 pr-4 pl-5
                shadow-card hover:bg-hover`,
              listItemEventBeforeClass:
                "absolute inset-y-0 left-0 w-1.5 bg-(--fc-event-color)",
              listItemEventInnerClass: "min-w-0 flex-1",
            },
            resourceTimeGrid: {
              dayMinWidth: 120,
            },
          }}
          businessHours={transformBusinessHours(businessHours)}
        />
      </div>
    </div>
  );
}
