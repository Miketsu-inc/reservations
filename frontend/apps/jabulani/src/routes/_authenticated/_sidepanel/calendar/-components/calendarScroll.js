import { timeGridViews } from "./calendarViews";

function findScroller(el, child) {
  let scroller = child;
  while (scroller && scroller !== el) {
    if (["auto", "scroll"].includes(getComputedStyle(scroller).overflowY))
      return scroller;
    scroller = scroller.parentElement;
  }
  return null;
}

// The headers are sticky, so the day around them is what gets measured.
function getAgendaDays(container) {
  return [...container.querySelectorAll("[data-date]")].map((header) => ({
    date: header.dataset.date,
    el: header.parentElement,
  }));
}

// Days without events aren't in the list, so this falls back to the next one
// that is, or to the end of the list.
export function scrollToAgendaDay(container, date, { smooth = false } = {}) {
  const days = getAgendaDays(container);
  const scroller = days.length && findScroller(document.body, days[0].el);
  if (!scroller) return;

  const day = days.find((day) => day.date >= date);
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  scroller.scrollTo({
    top: day
      ? scroller.scrollTop +
        day.el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top
      : scroller.scrollHeight,
    behavior: smooth && !reduceMotion ? "smooth" : "instant",
  });
}

export function getScrolledAgendaDay(container, scroller) {
  const days = getAgendaDays(container);
  // The last days can be too short to ever reach the top.
  const isAtEnd =
    scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
  if (isAtEnd) return days.at(-1)?.date;

  const top = scroller.getBoundingClientRect().top;
  return days.findLast((day) => day.el.getBoundingClientRect().top <= top + 1)
    ?.date;
}

// Centers the current time on mount and when the grid resizes. Measures the
// visible grid height to offset FullCalendar's top-aligned scrolling.
export function observeCurrentTime({ el, view }) {
  if (!timeGridViews.has(view.type)) return;

  const scroller = findScroller(el, el.querySelector("[data-time]"));
  if (!scroller) return;

  // Runs synchronously, since a view switch paints the new view before the
  // next animation frame. FullCalendar keeps the requested time and reapplies
  // it once the slot heights are measured.
  function center() {
    if (!scroller.clientHeight || !scroller.scrollHeight) return;

    const now = new Date();
    const currentMinutes =
      now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const visibleMinutes =
      (scroller.clientHeight / scroller.scrollHeight) * 24 * 60;

    view.calendar.scrollToTime({
      minutes: Math.max(0, currentMinutes - visibleMinutes / 2),
    });
  }

  const observer = new ResizeObserver(center);
  observer.observe(scroller);
  observer.observe(scroller.firstElementChild);

  return {
    center,
    disconnect() {
      observer.disconnect();
    },
  };
}
