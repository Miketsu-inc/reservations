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

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The header is sticky, so scroll to its day instead.
export function scrollToDay(header, behavior) {
  header.parentElement.scrollIntoView({ behavior });
}

export function getScrolledDay(scroller) {
  const headers = [...scroller.querySelectorAll("[data-date]")];
  const { scrollTop, clientHeight, scrollHeight } = scroller;
  const top = scroller.getBoundingClientRect().top + 1;

  // The last days can be too short to reach the top.
  const header =
    scrollTop + clientHeight >= scrollHeight - 1
      ? headers.at(-1)
      : headers.findLast(
          ({ parentElement }) =>
            parentElement.getBoundingClientRect().top <= top
        );
  return header?.dataset.date;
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

const LAYOUT_TIMEOUT_MS = 500;
const STABLE_FRAMES = 2;

// Calls back once the columns kept their place for a few frames.
export function whenLayoutSettles(el, callback) {
  const startedAt = performance.now();
  let lastLayout;
  let stableFrames = 0;

  function check() {
    const layout = [...el.querySelectorAll("[role=columnheader]")]
      .map((header) => header.getBoundingClientRect())
      .map(({ x, width, height }) => `${x},${width},${height}`)
      .join();
    stableFrames = layout && layout === lastLayout ? stableFrames + 1 : 0;
    lastLayout = layout;

    if (
      stableFrames >= STABLE_FRAMES ||
      performance.now() - startedAt > LAYOUT_TIMEOUT_MS
    ) {
      callback();
    } else {
      requestAnimationFrame(check);
    }
  }

  requestAnimationFrame(check);
}
