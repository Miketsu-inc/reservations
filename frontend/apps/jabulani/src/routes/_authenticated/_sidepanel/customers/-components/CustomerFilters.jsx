import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import {
  Button,
  CheckBox,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@reservations/components";
import { useWindowSize } from "@reservations/lib";

export default function CustomerFilters({
  sections,
  shownCount,
  totalCount,
  onReset,
}) {
  const { windowSize } = useWindowSize();
  const changedCount = sections.filter((section) => section.isChanged).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          aria-label="Filters"
          styles="data-popup-open:bg-hover shrink-0 p-3 text-sm md:py-2 md:pr-3
            md:pl-2.5"
          buttonText={
            <>
              {windowSize !== "sm" && "Filter"}
              {changedCount > 0 && (
                <span
                  className="bg-primary text-fg-on-primary ml-1.5 inline-block
                    min-w-5 rounded-full px-1.5 text-center text-xs
                    font-semibold tabular-nums"
                >
                  {changedCount}
                </span>
              )}
            </>
          }
        >
          <Icon
            icon={FilterHorizontalIcon}
            styles={`size-4 text-fg-muted
              ${windowSize !== "sm" ? "mr-1.5" : ""}`}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" styles="w-72! p-1.5!">
        <div className="flex items-center justify-between px-2 pt-1 pb-2">
          <p className="font-semibold">Filters</p>
          {changedCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="text-fg-muted hover:text-fg cursor-pointer text-sm
                font-medium"
            >
              Reset
            </button>
          )}
        </div>
        {sections.map((section) => (
          <FilterSection key={section.label} {...section} />
        ))}
        <p
          className="border-border-subtle text-fg-muted border-t px-2 pt-2.5
            pb-1 text-xs"
        >
          Showing {shownCount} of {totalCount} customers
        </p>
      </PopoverContent>
    </Popover>
  );
}

function FilterSection({ label, options, selected, onChange }) {
  function toggle(value) {
    if (!selected.includes(value)) {
      onChange([...selected, value]);
      return;
    }

    // an empty section would hide every customer
    if (selected.length > 1) {
      onChange(selected.filter((selectedValue) => selectedValue !== value));
    }
  }

  return (
    <div className="border-border-subtle border-t pt-1 pb-1.5">
      <p className="text-fg-muted px-2 pt-1.5 pb-1 text-xs font-medium">
        {label}
      </p>
      <ul>
        {options.map((option) => {
          const isSelected = selected.includes(option.value);

          return (
            <li key={option.value}>
              <button
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggle(option.value)}
                className="hover:bg-hover focus-visible:bg-hover flex w-full
                  cursor-pointer items-center gap-3 rounded-md px-2 py-1.5
                  text-left outline-hidden"
              >
                <CheckBox
                  checked={isSelected}
                  readOnly
                  tabIndex={-1}
                  styles="pointer-events-none"
                />
                <span className="flex-1">{option.label}</span>
                <span className="text-fg-muted text-xs tabular-nums">
                  {option.count}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
