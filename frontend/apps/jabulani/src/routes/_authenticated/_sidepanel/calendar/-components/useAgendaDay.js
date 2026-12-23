import { formatToDateString } from "@reservations/lib";
import { useRef, useState } from "react";
import {
  getScrolledDay,
  prefersReducedMotion,
  scrollToDay,
} from "./calendarScroll";

function getInitialDay(start, end) {
  const today = formatToDateString(new Date());
  return start <= today && today < end ? today : start;
}

export default function useAgendaDay(search, calendarRef) {
  const [agendaDay, setAgendaDay] = useState(() =>
    getInitialDay(search.start, search.end)
  );
  const listRef = useRef(null);
  // Keeps the picked day active until the user scrolls, since the last days
  // can't reach the top of the list.
  const pinnedDayRef = useRef(agendaDay);

  function pinDay(day) {
    pinnedDayRef.current = day;
    setAgendaDay(day);
  }

  function unpinDay() {
    pinnedDayRef.current = null;
  }

  function selectDay(date) {
    const day = formatToDateString(date);
    pinDay(day);

    const header = listRef.current.querySelector(`[data-date="${day}"]`);
    if (header) {
      scrollToDay(header, prefersReducedMotion() ? "instant" : "smooth");
    } else {
      calendarRef.current.getApi().gotoDate(day);
    }
  }

  function changeWeek(start, end) {
    const pinnedDay = pinnedDayRef.current;
    if (!pinnedDay || pinnedDay < start || pinnedDay >= end) {
      pinDay(getInitialDay(start, end));
    }
  }

  function scrollToPinnedDay(header) {
    if (header.dataset.date === pinnedDayRef.current) scrollToDay(header);
  }

  function followScroll(e) {
    if (pinnedDayRef.current) return;

    const day = getScrolledDay(e.target);
    if (day) setAgendaDay(day);
  }

  return {
    agendaDay,
    selectDay,
    changeWeek,
    scrollToPinnedDay,
    listProps: {
      ref: listRef,
      onScrollCapture: followScroll,
      onPointerDown: unpinDay,
      onWheel: unpinDay,
      onKeyDown: unpinDay,
    },
  };
}
