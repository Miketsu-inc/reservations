import { FilterHorizontalIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import {
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@reservations/components";
import { useWindowSize } from "@reservations/lib";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "blacklisted", label: "Blacklisted" },
];

export default function CustomerFilters({ status, counts, onStatusChange }) {
  const { windowSize } = useWindowSize();
  const filterCount = status === "active" ? 0 : 1;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Filters"
          className="bg-bg-input text-fg border-border-strong shadow-card
            hover:bg-hover data-popup-open:bg-hover flex shrink-0 cursor-pointer
            items-center gap-1.5 rounded-lg border p-3 text-sm md:py-2 md:pr-3
            md:pl-2.5"
        >
          <Icon icon={FilterHorizontalIcon} styles="size-4 text-fg-muted" />
          {windowSize !== "sm" && "Filter"}
          {filterCount > 0 && (
            <span
              className="bg-primary text-fg-on-primary min-w-5 rounded-full
                px-1.5 text-center text-xs font-semibold tabular-nums"
            >
              {filterCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" styles="w-56!">
        <div className="flex items-center justify-between px-2 pt-1 pb-2">
          <p className="text-fg-muted text-xs font-medium">Status</p>
          {filterCount > 0 && (
            <button
              type="button"
              onClick={() => onStatusChange("active")}
              className="text-fg-muted hover:text-fg cursor-pointer text-xs
                font-medium"
            >
              Reset
            </button>
          )}
        </div>
        <ul>
          {STATUS_OPTIONS.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                aria-pressed={status === option.value}
                onClick={() => onStatusChange(option.value)}
                className="hover:bg-hover focus-visible:bg-hover flex w-full
                  cursor-pointer items-center justify-between rounded-md py-1.5
                  pr-1 pl-2 text-left outline-hidden"
              >
                <span className="flex-1">{option.label}</span>
                <span className="text-fg-muted pr-1 text-xs tabular-nums">
                  {counts[option.value]}
                </span>
                <span className="size-5 shrink-0">
                  {status === option.value && (
                    <Icon icon={Tick02Icon} styles="size-5 text-fg-primary" />
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
