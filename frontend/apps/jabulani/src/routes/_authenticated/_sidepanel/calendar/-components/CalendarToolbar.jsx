import { ArrowDown01Icon, ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import {
  Button,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SmallCalendar,
  Toggle,
  ToggleGroup,
} from "@reservations/components";
import { LoaderIcon } from "@reservations/assets";
import { useState } from "react";

// Intl joins ranges with an en dash
const RANGE_DASH = /\s*[–—]\s*/g;

export function formatCalendarTitle(start, last) {
  const isSameMonth =
    start.getMonth() === last.getMonth() &&
    start.getFullYear() === last.getFullYear();

  return new Intl.DateTimeFormat(undefined, {
    month: isSameMonth ? "long" : "short",
    year: "numeric",
  })
    .formatRange(start, last)
    .replace(RANGE_DASH, " - ");
}

function CalendarViewSwitcher({ ranges, value, onChange }) {
  return (
    <ToggleGroup variant="segmented" value={value} onValueChange={onChange}>
      {ranges.map((range) => (
        <Toggle
          key={range.value}
          value={range.value}
          aria-label={range.label}
          title={range.label}
        >
          <Icon icon={range.icon} styles="size-5" />
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

export function CalendarTitle({ visibleDates, firstDayOfWeek, onSelect }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${visibleDates?.title}, pick a date`}
          className="hover:bg-hover data-popup-open:bg-hover -mx-2 flex
            cursor-pointer items-center gap-1.5 rounded-lg px-2 py-0.75 text-2xl
            font-semibold whitespace-nowrap"
        >
          {visibleDates?.title}
          <Icon
            icon={ArrowDown01Icon}
            styles={`text-fg-muted size-5 shrink-0 transition-transform
              ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        styles="w-fit p-0!"
        align="start"
        aria-label="Pick a date"
      >
        <SmallCalendar
          highlightedRange={visibleDates?.range}
          firstDayOfWeek={firstDayOfWeek}
          onSelect={(date) => {
            onSelect(date);
            setIsOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export default function CalendarToolbar({
  visibleDates,
  isLoading,
  firstDayOfWeek,
  onSelectDate,
  onPrev,
  onToday,
  onNext,
  onPreload,
  ranges,
  range,
  onRangeChange,
  children,
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 pb-3">
      <div className="flex flex-row items-center gap-1">
        <button
          className="text-fg-muted hover:bg-hover hover:text-fg cursor-pointer
            rounded-lg p-1.75"
          type="button"
          aria-label={visibleDates?.buttons.prev.hint}
          onClick={onPrev}
          onPointerEnter={() => onPreload(-1)}
          onFocus={() => onPreload(-1)}
        >
          <Icon icon={ArrowLeft01Icon} styles="size-6" />
        </button>
        <Button
          variant="secondary"
          styles="px-3 py-2 text-sm"
          buttonText="Today"
          onClick={onToday}
        />
        <button
          className="text-fg-muted hover:bg-hover hover:text-fg cursor-pointer
            rounded-lg p-1.75"
          type="button"
          aria-label={visibleDates?.buttons.next.hint}
          onClick={onNext}
          onPointerEnter={() => onPreload(1)}
          onFocus={() => onPreload(1)}
        >
          <Icon icon={ArrowLeft01Icon} styles="size-6 rotate-180" />
        </button>
      </div>
      <CalendarTitle
        visibleDates={visibleDates}
        firstDayOfWeek={firstDayOfWeek}
        onSelect={onSelectDate}
      />
      {isLoading && (
        <span
          role="status"
          aria-label="Loading bookings"
          className="transition-opacity delay-300 starting:opacity-0"
        >
          <LoaderIcon styles="text-fg-muted size-5" />
        </span>
      )}
      <div className="ml-auto flex items-center gap-2">
        {ranges.length > 1 && (
          <CalendarViewSwitcher
            ranges={ranges}
            value={range}
            onChange={onRangeChange}
          />
        )}
        {children}
      </div>
    </div>
  );
}
