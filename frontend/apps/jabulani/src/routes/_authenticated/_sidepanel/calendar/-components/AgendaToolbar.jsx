import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { dateStringToLocalDate, formatToDateString } from "@reservations/lib";
import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CalendarTitle } from "./CalendarToolbar";

const DAYS_IN_WEEK = 7;
const SLIDE_MS = 250;
const DRAG_START_PX = 6;
// A drag this long changes the week, a quick flick can be shorter.
const SWIPE_PX = 40;
const FLICK_PX = 12;
const FLICK_SPEED = 0.25;
const WHEEL_IDLE_MS = 120;
// The margin between the weeks, same as the padding of the page.
const WEEK_GAP_PX = 16;

const WEEK_POSITIONS = {
  [-1]: "absolute top-0 right-full mr-4",
  0: "",
  1: "absolute top-0 left-full ml-4",
};

function formatMonthTitle(date) {
  const isThisYear = date.getFullYear() === new Date().getFullYear();

  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: isThisYear ? undefined : "numeric",
  }).format(date);
}

function getWeekDays(weekStart, weekOffset) {
  return Array.from(
    { length: DAYS_IN_WEEK },
    (_, index) =>
      new Date(
        weekStart.getFullYear(),
        weekStart.getMonth(),
        weekStart.getDate() + weekOffset * DAYS_IN_WEEK + index
      )
  );
}

function WeekDay({ date, isActive, isToday, onSelect }) {
  const fullDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
  }).format(date);
  const weekday = new Intl.DateTimeFormat(undefined, {
    weekday: "narrow",
  }).format(date);

  let numberStyles = "";
  if (isActive) numberStyles = "bg-primary text-fg-on-primary";
  else if (isToday) numberStyles = "text-fg-primary";

  // As wide as the circle, so the first and last one line up with the page.
  // The pseudo element extends the touch target into the gaps.
  return (
    <button
      type="button"
      aria-label={fullDate}
      aria-pressed={isActive}
      aria-current={isToday ? "date" : undefined}
      onClick={() => onSelect(date)}
      className="focus-visible:outline-primary relative flex w-9 cursor-pointer
        flex-col items-center gap-1 rounded-lg py-1 after:absolute
        after:-inset-x-2 after:inset-y-0 focus-visible:outline-2"
    >
      <span className="text-fg-muted text-xs">{weekday}</span>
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

function addWeeks(weekStart, weeks) {
  return getWeekDays(weekStart, weeks)[0];
}

function getOffset(track) {
  return new DOMMatrix(getComputedStyle(track).transform).m41;
}

function clamp(value, limit) {
  return Math.max(-limit, Math.min(limit, value));
}

// Renders the previous and next week on the sides, so they can be dragged in.
// The strip moves on right away and the calendar only follows once the swiping
// stops, so quick swipes aren't held up by loading the weeks in between.
function WeekStrip({ ref, weekStart, activeDay, onSelectDay, onWeekChange }) {
  const weekKey = formatToDateString(weekStart);
  const [shownWeek, setShownWeek] = useState({ weekKey, start: weekStart });
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const gestureRef = useRef(null);
  const wasDraggedRef = useRef(false);
  const slideFromRef = useRef(0);
  const settleTimerRef = useRef(null);

  if (shownWeek.weekKey !== weekKey) {
    setShownWeek({ weekKey, start: weekStart });
  }

  const shownStart = shownWeek.start;
  const shownKey = formatToDateString(shownStart);
  const today = formatToDateString(new Date());

  function slideFrom(offset) {
    const track = trackRef.current;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    track.getAnimations().forEach((animation) => animation.cancel());
    track.style.transform = "";
    if (offset === 0 || reduceMotion) return;

    track.animate(
      [{ transform: `translateX(${offset}px)` }, { transform: "none" }],
      { duration: SLIDE_MS, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
    );
  }

  const slideToShownWeek = useEffectEvent(() => {
    slideFrom(slideFromRef.current);
    slideFromRef.current = 0;
  });

  useLayoutEffect(() => {
    slideToShownWeek();
  }, [shownKey]);

  useEffect(() => () => clearTimeout(settleTimerRef.current), [weekKey]);

  function scheduleWeekChange(start) {
    clearTimeout(settleTimerRef.current);
    if (formatToDateString(start) === weekKey) return;

    settleTimerRef.current = setTimeout(() => onWeekChange(start), SLIDE_MS);
  }

  function moveWeek(direction) {
    const width = trackRef.current.clientWidth + WEEK_GAP_PX;
    const start = addWeeks(shownStart, direction);

    // The new week starts where it was visible on the side.
    slideFromRef.current = clamp(
      getOffset(trackRef.current) + direction * width,
      width
    );
    setShownWeek({ weekKey, start });
    scheduleWeekChange(start);
  }

  useImperativeHandle(ref, () => ({ moveWeek }));

  function handlePointerDown(e) {
    wasDraggedRef.current = false;
    if (!e.isPrimary || e.button !== 0) return;

    gestureRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      offset: 0,
      isDragging: false,
    };
  }

  function handlePointerMove(e) {
    const gesture = gestureRef.current;
    if (!gesture || !e.isPrimary) return;

    if (e.buttons === 0) {
      gestureRef.current = null;
      return;
    }

    const deltaX = e.clientX - gesture.x;
    const deltaY = e.clientY - gesture.y;
    const track = trackRef.current;

    if (!gesture.isDragging) {
      if (Math.abs(deltaX) < DRAG_START_PX) return;
      if (Math.abs(deltaX) < Math.abs(deltaY)) return;

      gesture.isDragging = true;
      gesture.offset = getOffset(track);
      wasDraggedRef.current = true;
      clearTimeout(settleTimerRef.current);
      track.getAnimations().forEach((animation) => animation.cancel());
      viewportRef.current.setPointerCapture(e.pointerId);
    }

    const offset = clamp(
      gesture.offset + deltaX,
      track.clientWidth + WEEK_GAP_PX
    );
    track.style.transform = `translateX(${offset}px)`;
  }

  function handlePointerEnd(e) {
    const gesture = gestureRef.current;
    if (!gesture || !e.isPrimary) return;

    gestureRef.current = null;
    if (!gesture.isDragging) return;

    // Only the click fired by this drag is ignored, touch drags don't have one.
    setTimeout(() => {
      wasDraggedRef.current = false;
    });

    const deltaX = e.clientX - gesture.x;
    const speed = Math.abs(deltaX) / Math.max(e.timeStamp - gesture.time, 1);
    const isSwipe =
      e.type === "pointerup" &&
      (Math.abs(deltaX) > SWIPE_PX ||
        (Math.abs(deltaX) > FLICK_PX && speed > FLICK_SPEED));

    if (isSwipe) {
      moveWeek(deltaX < 0 ? 1 : -1);
    } else {
      slideFrom(getOffset(trackRef.current));
      scheduleWeekChange(shownStart);
    }
  }

  function handleClickCapture(e) {
    if (!wasDraggedRef.current) return;

    wasDraggedRef.current = false;
    e.stopPropagation();
  }

  const moveWeekOnWheel = useEffectEvent(moveWeek);

  // Trackpads swipe with wheel events. React's wheel listeners are passive, so
  // they can't stop the browser from also going back a page.
  useEffect(() => {
    const viewport = viewportRef.current;
    let total = 0;
    let hasMoved = false;
    let idleTimer;

    function handleWheel(e) {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();

      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        total = 0;
        hasMoved = false;
      }, WHEEL_IDLE_MS);

      total += e.deltaX;
      if (hasMoved || Math.abs(total) < SWIPE_PX) return;

      hasMoved = true;
      moveWeekOnWheel(total > 0 ? 1 : -1);
    }

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      clearTimeout(idleTimer);
      viewport.removeEventListener("wheel", handleWheel);
    };
  }, []);

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClickCapture={handleClickCapture}
      className="-mx-4 touch-pan-y overflow-hidden px-4 select-none"
    >
      <div ref={trackRef} className="relative">
        {[-1, 0, 1].map((weekOffset) => {
          const days = getWeekDays(shownStart, weekOffset);

          return (
            <div
              key={formatToDateString(days[0])}
              inert={weekOffset !== 0}
              className={`flex w-full justify-between
              ${WEEK_POSITIONS[weekOffset]}`}
            >
              {days.map((date) => {
                const day = formatToDateString(date);

                return (
                  <WeekDay
                    key={day}
                    date={date}
                    isActive={day === activeDay}
                    isToday={day === today}
                    onSelect={onSelectDay}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AgendaToolbar({
  weekRange,
  activeDay,
  firstDayOfWeek,
  onSelectDay,
  onWeekChange,
  children,
}) {
  const weekStripRef = useRef(null);

  return (
    <div
      className="bg-bg-raised shadow-card relative z-10 -mx-4 -mt-4 mb-2 flex
        shrink-0 flex-col gap-2 rounded-b-2xl border-b px-4 pt-4 pb-2"
    >
      <div className="relative flex h-10.5 items-center gap-2">
        <CalendarTitle
          title={formatMonthTitle(dateStringToLocalDate(activeDay))}
          range={weekRange}
          firstDayOfWeek={firstDayOfWeek}
          onSelect={onSelectDay}
        />
        <WeekButton
          label="Previous week"
          onClick={() => weekStripRef.current.moveWeek(-1)}
        />
        <WeekButton
          label="Next week"
          iconStyles="rotate-180"
          onClick={() => weekStripRef.current.moveWeek(1)}
        />
        <div className="ml-auto">{children}</div>
      </div>
      <WeekStrip
        ref={weekStripRef}
        weekStart={weekRange.from}
        activeDay={activeDay}
        onSelectDay={onSelectDay}
        onWeekChange={onWeekChange}
      />
    </div>
  );
}
