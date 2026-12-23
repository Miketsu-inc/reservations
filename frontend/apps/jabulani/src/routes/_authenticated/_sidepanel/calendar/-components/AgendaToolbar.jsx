import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import {
  calculateStartEndTime,
  dateStringToLocalDate,
  formatToDateString,
} from "@reservations/lib";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { prefersReducedMotion } from "./calendarScroll";
import { CalendarTitle } from "./CalendarToolbar";

const SLIDE_MS = 250;
const DRAG_START_PX = 6;
const SWIPE_PX = 20;
const WHEEL_IDLE_MS = 120;
const WEEK_GAP_PX = 16;

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
const fullDateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "full",
});

const weeks = [
  { offset: -1, styles: "absolute top-0 right-full mr-4" },
  { offset: 0, styles: "" },
  { offset: 1, styles: "absolute top-0 left-full ml-4" },
];

function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function formatMonthTitle(date) {
  const isThisYear = date.getFullYear() === new Date().getFullYear();

  return date.toLocaleDateString(undefined, {
    month: "long",
    year: isThisYear ? undefined : "numeric",
  });
}

function WeekDay({ date, isActive, isToday, onSelect }) {
  let numberStyles = "";
  if (isActive) numberStyles = "bg-primary text-fg-on-primary";
  else if (isToday) numberStyles = "text-fg-primary";

  return (
    <button
      type="button"
      aria-label={fullDateFormat.format(date)}
      aria-pressed={isActive}
      aria-current={isToday ? "date" : undefined}
      onClick={() => onSelect(date)}
      className="focus-visible:outline-primary relative flex w-9 cursor-pointer
        flex-col items-center gap-1 rounded-lg py-1 after:absolute
        after:-inset-x-2 after:inset-y-0 focus-visible:outline-2"
    >
      <span className="text-fg-muted text-xs">
        {weekdayFormat.format(date)}
      </span>
      <span
        className={`flex size-9 items-center justify-center rounded-full
          font-semibold tabular-nums ${numberStyles}`}
      >
        {date.getDate()}
      </span>
    </button>
  );
}

function WeekButton({ label, iconStyles = "", onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="text-fg-muted hover:bg-hover hover:text-fg sr-only shrink-0
        cursor-pointer rounded-lg focus:not-sr-only focus:p-1.75 md:not-sr-only
        md:p-1.75"
    >
      <Icon icon={ArrowLeft01Icon} styles={`size-6 ${iconStyles}`} />
    </button>
  );
}

export default function AgendaToolbar({
  activeDay,
  firstDayOfWeek,
  onSelectDay,
  onWeekChange,
  children,
}) {
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef(null);
  // Ahead of the calendar until the swiping stops, so quick swipes don't load
  // every week in between.
  const [swipedWeek, setSwipedWeek] = useState(null);

  const activeDate = dateStringToLocalDate(activeDay);
  const activeWeek = dateStringToLocalDate(
    calculateStartEndTime("agenda", firstDayOfWeek, activeDate).start
  );
  const weekStart = swipedWeek ?? activeWeek;
  const today = formatToDateString(new Date());

  const commitSwipe = useEffectEvent(() => {
    setSwipedWeek(null);
    onWeekChange(swipedWeek);
  });

  useEffect(() => {
    if (!swipedWeek) return;

    const timer = setTimeout(() => commitSwipe(), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [swipedWeek]);

  function selectDay(date) {
    setSwipedWeek(null);
    onSelectDay(date);
  }

  function slideFrom(offset) {
    if (prefersReducedMotion()) return;

    trackRef.current.animate(
      [{ transform: `translateX(${offset}px)` }, { transform: "none" }],
      { duration: SLIDE_MS, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
    );
  }

  function moveWeek(direction, dragged = 0) {
    const width = trackRef.current.clientWidth + WEEK_GAP_PX;

    setSwipedWeek(addDays(weekStart, direction * 7));
    slideFrom(dragged + direction * width);
  }

  const moveWeekOnWheel = useEffectEvent((direction) => moveWeek(direction));

  // React's wheel listeners are passive, so they can't stop a trackpad swipe
  // from also going back a page.
  useEffect(() => {
    const viewport = viewportRef.current;
    let distance = 0;
    let idleTimer;

    function wheelHandler(e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();

      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => (distance = 0), WHEEL_IDLE_MS);

      const hadSwiped = Math.abs(distance) >= SWIPE_PX;
      distance += e.deltaX;
      if (!hadSwiped && Math.abs(distance) >= SWIPE_PX) {
        moveWeekOnWheel(Math.sign(distance));
      }
    }

    viewport.addEventListener("wheel", wheelHandler, { passive: false });
    return () => {
      clearTimeout(idleTimer);
      viewport.removeEventListener("wheel", wheelHandler);
    };
  }, []);

  function dragStartHandler(e) {
    if (e.isPrimary) dragRef.current = { startX: e.clientX, offset: 0 };
  }

  function dragMoveHandler(e) {
    const drag = dragRef.current;
    if (!drag || !e.isPrimary || !e.buttons) return;

    const offset = e.clientX - drag.startX;
    if (!drag.offset) {
      if (Math.abs(offset) < DRAG_START_PX) return;

      e.currentTarget.setPointerCapture(e.pointerId);
      trackRef.current.getAnimations().forEach((slide) => slide.cancel());
    }

    drag.offset = offset;
    trackRef.current.style.transform = `translateX(${offset}px)`;
  }

  function dragEndHandler(e) {
    const offset = e.isPrimary && dragRef.current?.offset;
    if (!offset) return;

    dragRef.current = null;
    trackRef.current.style.transform = "";

    if (Math.abs(offset) < SWIPE_PX) slideFrom(offset);
    else moveWeek(offset < 0 ? 1 : -1, offset);
  }

  return (
    <div
      className="bg-bg-raised shadow-card relative z-10 -mx-4 -mt-4 mb-2 flex
        shrink-0 flex-col gap-2 rounded-b-2xl border-b px-4 pt-4 pb-2"
    >
      <div className="relative flex h-10.5 items-center gap-2">
        <CalendarTitle
          visibleDates={{
            title: formatMonthTitle(activeDate),
            range: { from: activeWeek, to: addDays(activeWeek, 6) },
          }}
          firstDayOfWeek={firstDayOfWeek}
          onSelect={selectDay}
        />
        <WeekButton label="Previous week" onClick={() => moveWeek(-1)} />
        <WeekButton
          label="Next week"
          iconStyles="rotate-180"
          onClick={() => moveWeek(1)}
        />
        <div className="ml-auto">{children}</div>
      </div>
      <div
        ref={viewportRef}
        onPointerDown={dragStartHandler}
        onPointerMove={dragMoveHandler}
        onPointerUp={dragEndHandler}
        onPointerCancel={dragEndHandler}
        className="-mx-4 touch-pan-y overflow-clip px-4 select-none"
      >
        <div ref={trackRef} className="relative">
          {weeks.map(({ offset, styles }) => (
            <div
              key={offset}
              inert={offset !== 0}
              className={`flex w-full justify-between ${styles}`}
            >
              {Array.from({ length: 7 }, (_, index) => {
                const date = addDays(weekStart, offset * 7 + index);
                const day = formatToDateString(date);

                return (
                  <WeekDay
                    key={index}
                    date={date}
                    isActive={day === activeDay}
                    isToday={day === today}
                    onSelect={selectDay}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
