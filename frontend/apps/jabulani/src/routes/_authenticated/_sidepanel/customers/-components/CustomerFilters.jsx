import { FilterHorizontalIcon } from "@hugeicons/core-free-icons";
import {
  Button,
  CheckBox,
  Icon,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@reservations/components";

export const CUSTOMER_FILTERS = [
  {
    key: "blacklist",
    label: "Blacklist",
    isManagerOnly: true,
    valueOf: (customer) =>
      customer.is_blacklisted ? "blacklisted" : "not_blacklisted",
    options: [
      { value: "not_blacklisted", label: "Not blacklisted" },
      { value: "blacklisted", label: "Blacklisted" },
    ],
    defaultValues: ["not_blacklisted"],
  },
  {
    key: "account",
    label: "Account",
    valueOf: (customer) => (customer.is_dummy ? "manual" : "signed_up"),
    options: [
      { value: "signed_up", label: "Signed up" },
      { value: "manual", label: "Added manually" },
    ],
    defaultValues: ["signed_up", "manual"],
  },
];

// a comma separated list per filter, left out of the url when it is the default
export function toFilterSearch(filter, values) {
  const isDefault =
    values.length === filter.defaultValues.length &&
    values.every((value) => filter.defaultValues.includes(value));

  return isDefault ? undefined : values.join(",");
}

export function validateFilterSearch(search) {
  return Object.fromEntries(
    CUSTOMER_FILTERS.map((filter) => {
      const values = String(search[filter.key] ?? "")
        .split(",")
        .filter((value) =>
          filter.options.some((option) => option.value === value)
        );

      return [
        filter.key,
        values.length ? toFilterSearch(filter, values) : undefined,
      ];
    })
  );
}

export function selectedFilterValues(filter, search) {
  return search[filter.key]?.split(",") ?? filter.defaultValues;
}

export default function CustomerFilters({
  filters,
  search,
  customers,
  shownCount,
  onChange,
  onReset,
}) {
  const changedCount = filters.filter(
    (filter) => search[filter.key] !== undefined
  ).length;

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
              <span className="max-md:hidden">Filter</span>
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
            styles="size-4 text-fg-muted md:mr-1.5"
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
        {filters.map((filter) => (
          <FilterSection
            key={filter.key}
            filter={filter}
            selected={selectedFilterValues(filter, search)}
            customers={customers}
            onChange={(values) => onChange(filter, values)}
          />
        ))}
        <p
          className="border-border-subtle text-fg-muted border-t px-2 pt-2.5
            pb-1 text-xs"
        >
          Showing {shownCount} of {customers.length} customers
        </p>
      </PopoverContent>
    </Popover>
  );
}

function FilterSection({ filter, selected, customers, onChange }) {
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
        {filter.label}
      </p>
      <ul>
        {filter.options.map((option) => (
          <li key={option.value}>
            <label
              className="hover:bg-hover flex w-full cursor-pointer items-center
                gap-3 rounded-md px-2 py-1.5"
            >
              <CheckBox
                checked={selected.includes(option.value)}
                onChange={() => toggle(option.value)}
              />
              <span className="flex-1">{option.label}</span>
              <span className="text-fg-muted text-xs tabular-nums">
                {
                  customers.filter(
                    (customer) => filter.valueOf(customer) === option.value
                  ).length
                }
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
