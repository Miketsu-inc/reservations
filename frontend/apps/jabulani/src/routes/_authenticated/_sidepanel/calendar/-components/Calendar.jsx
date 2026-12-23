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
  useSuspenseQueries,
} from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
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
import {
  getScrolledAgendaDay,
  observeCurrentTime,
  scrollToAgendaDay,
} from "./calendarScroll";
import CalendarSidePanel from "./CalendarSidePanel";
import calendarTheme from "./calendarTheme";
import CalendarToolbar, { formatCalendarTitle } from "./CalendarToolbar";
import {
  getCalendarRange,
  getCalendarRanges,
  getCalendarView,
  hasTeamColumns,
  resolveCalendarRange,
  timeGridViews,
} from "./calendarViews";
import CreateMenu, { CalendarCreateMenu } from "./CreateMenu";
import ResourceTimeGridPlugin from "./ResourceTimeGridPlugin";

import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/breezy/theme.css";

// shared array keeps the useMemo's stable.
const NO_TEAM_MEMBERS = [];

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

// The dates are "YYYY-MM-DD" strings, end is exclusive.
function isDayInRange(day, start, end) {
  return start <= day && day < end;
}

function getInitialAgendaDay(start, end) {
  const today = formatToDateString(new Date());
  return isDayInRange(today, start, end) ? today : start;
}

export default function Calendar({ router, search }) {
  const { bookingId } = useParams({ strict: false });
  const [sidePanelState, setSidePanelState] = useState(() =>
    bookingId ? createBookingPanelState(bookingId) : defaultSidePanelState
  );
  const [visibleDates, setVisibleDates] = useState(null);
  const [createSelection, setCreateSelection] = useState(null);
  const [agendaDay, setAgendaDay] = useState(() =>
    getInitialAgendaDay(search.start, search.end)
  );

  // Keep the old booking only when the route disappears, so its panel can
  // animate out before the transition callback clears it.
  if (bookingId && sidePanelState.bookingId !== bookingId) {
    setSidePanelState(createBookingPanelState(bookingId));
  }

  const { merchantId, employeeId, can } = useAuth();
  const canViewTeam = can.viewAll(RESOURCES.TEAM);
  const {
    data: events = { bookings: [], blocked_times: [] },
    isError,
    error,
    isPlaceholderData,
  } = useQuery({
    ...calendarQueries.events(merchantId, search.start, search.end),
    placeholderData: keepPreviousData,
  });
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
  const agendaRef = useRef(null);
  // The picked day stays active until the user scrolls the agenda, since a day
  // that is empty or near the end of the list can't be scrolled to the top.
  const pinnedAgendaDayRef = useRef(agendaDay);
  const dragRevertRef = useRef(null);
  const isDraggingRef = useRef(false);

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

  // Who a booking belongs to is only worth showing when it can differ.
  const showAssignees = filterOptionIds.length > 1;
  const membersById = useMemo(
    () =>
      showAssignees
        ? new Map(teamMembers.map((member) => [member.id, member]))
        : null,
    [showAssignees, teamMembers]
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

  const agendaEvents = useMemo(() => {
    // A completely empty week has its own message.
    if (isPlaceholderData || calendarEvents.length === 0) return calendarEvents;

    return [
      ...calendarEvents,
      ...formatEmptyDays(calendarEvents, search.start, search.end),
    ];
  }, [calendarEvents, isPlaceholderData, search.start, search.end]);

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

    setSidePanelState(createBookingPanelState(event.id, event));

    router.navigate({
      to: "/calendar/bookings/$bookingId",
      params: { bookingId: event.id },
      search,
    });
  }

  function openSidePanelAtTime(
    type,
    {
      start = getCalendarCreateStart(
        isAgenda
          ? dateStringToLocalDate(agendaDay)
          : calendarRef.current.getApi().getDate()
      ),
      employeeId = null,
      allDay = false,
    } = {}
  ) {
    openSidePanel(type, null, start.toISOString(), {
      initialStart: start,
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

    const pinnedDay = pinnedAgendaDayRef.current;
    if (!pinnedDay || !isDayInRange(pinnedDay, start, end)) {
      pinAgendaDay(getInitialAgendaDay(start, end));
    }

    if (range === search.view && start === search.start && end === search.end) {
      return;
    }

    router.navigate({
      to: "/calendar",
      search: (prev) => ({ ...prev, view: range, start, end }),
      replace: true,
    });
  }

  function pinAgendaDay(day) {
    pinnedAgendaDayRef.current = day;
    setAgendaDay(day);
  }

  function selectAgendaDayHandler(date) {
    const { view } = calendarRef.current.getApi();
    const day = formatToDateString(date);
    const start = formatToDateString(view.activeStart);
    const end = formatToDateString(view.activeEnd);
    pinAgendaDay(day);

    if (isDayInRange(day, start, end)) {
      scrollToAgendaDay(agendaRef.current, day, { smooth: true });
    } else {
      changeDateHandler(date);
    }
  }

  function unpinAgendaDay() {
    pinnedAgendaDayRef.current = null;
  }

  function agendaScrollHandler(e) {
    if (!isAgenda || pinnedAgendaDayRef.current) return;

    const day = getScrolledAgendaDay(agendaRef.current, e.target);
    if (day) setAgendaDay(day);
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

  if (isError) {
    return <ServerError error={error.message} />;
  }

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
        isFloating={isWindowSmall}
        onCreateBlockedTime={() => openSidePanelAtTime("blocked-time")}
        onCreateBooking={() => openSidePanelAtTime("new-booking")}
      />
    </>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pt-4">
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
          weekRange={
            visibleDates?.range ?? { from: getInitialCalendarDate(search) }
          }
          activeDay={agendaDay}
          firstDayOfWeek={preferences.first_day_of_week}
          onSelectDay={selectAgendaDayHandler}
          onWeekChange={changeDateHandler}
        >
          {toolbarActions}
        </AgendaToolbar>
      ) : (
        <CalendarToolbar
          visibleDates={visibleDates}
          firstDayOfWeek={preferences.first_day_of_week}
          onSelectDate={changeDateHandler}
          onPrev={() => calendarRef.current.getApi().prev()}
          onToday={todayButtonHandler}
          onNext={() => calendarRef.current.getApi().next()}
          ranges={calendarRanges}
          range={calendarRange}
          onRangeChange={changeRangeHandler}
        >
          {toolbarActions}
        </CalendarToolbar>
      )}
      <div
        ref={agendaRef}
        className="min-h-0 w-full flex-1 overflow-hidden"
        onScrollCapture={agendaScrollHandler}
        onPointerDown={unpinAgendaDay}
        onWheel={unpinAgendaDay}
        onKeyDown={unpinAgendaDay}
      >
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
          className={
            resolvedView === "listWeek" ? "bg-transparent!" : undefined
          }
          headerToolbar={false}
          prevHint={(unit) => `Previous ${unit || "2 days"}`}
          nextHint={(unit) => `Next ${unit || "2 days"}`}
          viewDidMount={(info) => {
            calendarScrollRef.current = observeCurrentTime(info);
          }}
          viewWillUnmount={() => {
            calendarScrollRef.current?.disconnect();
            calendarScrollRef.current = null;
          }}
          events={isAgenda ? agendaEvents : calendarEvents}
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
          eventClick={(e) => {
            const type = e.event.extendedProps.type;
            if (type === "empty") return;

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
              noEventsText: "Nothing scheduled this week",
              noEventsClass: "flex flex-1 items-center justify-center",
              noEventsInnerClass: "text-fg-muted text-sm",
              listDayFormat: {
                weekday: "long",
                month: "short",
                day: "numeric",
              },
              listDayHeaderContent: (info) => <ListDayHeader info={info} />,
              // The days mount again whenever another week loads. With cached
              // events that is before agendaRef is set, so use their own list.
              listDayHeaderDidMount: ({ el }) => {
                const day = pinnedAgendaDayRef.current;
                if (day) scrollToAgendaDay(el.parentElement.parentElement, day);
              },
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
