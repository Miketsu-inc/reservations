import { Avatar, CheckBox, SearchInput } from "@reservations/components";
import { formatShortName, toAvatar } from "@reservations/lib";
import { useState } from "react";
import RatingSummary from "../../../-components/RatingSummary";

const COLLAPSED_COUNT = 5;

const SKELETON_WIDTHS = ["w-28", "w-20", "w-24"];

function FilterItemsSkeleton({ hasAvatar }) {
  return (
    <div className="flex animate-pulse flex-col gap-2" aria-hidden="true">
      {SKELETON_WIDTHS.map((width) => (
        <div
          key={width}
          className={`flex items-center justify-between gap-2 px-2
          ${hasAvatar ? "h-9" : "h-8"}`}
        >
          <div className="flex items-center gap-3">
            <div className="bg-hover size-5 shrink-0 rounded" />
            {hasAvatar && (
              <div className="bg-hover size-6 shrink-0 rounded-full" />
            )}
            <div className={`bg-hover h-4 rounded ${width}`} />
          </div>
          <div className="bg-hover h-4 w-6 rounded" />
        </div>
      ))}
    </div>
  );
}

function FilterGroup({
  title,
  items,
  selectedIds,
  onChange,
  searchPlaceholder,
  emptyText,
  isLoading,
  renderLabel,
  renderMeta,
}) {
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  const term = search.trim().toLowerCase();
  const filteredItems = term
    ? items.filter((item) => item.name.toLowerCase().includes(term))
    : items;
  const visibleItems = showAll
    ? filteredItems
    : filteredItems.slice(0, COLLAPSED_COUNT);
  const hiddenCount = filteredItems.length - COLLAPSED_COUNT;

  function toggle(id) {
    onChange(
      selectedIds.includes(id)
        ? selectedIds.filter((selectedId) => selectedId !== id)
        : [...selectedIds, id]
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">{title}</h3>
        {selectedIds.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-fg-muted hover:text-fg cursor-pointer text-sm"
          >
            Clear
          </button>
        )}
      </div>

      <SearchInput
        placeholder={searchPlaceholder}
        searchText={search}
        onChange={setSearch}
      />

      <div className="flex flex-col gap-2" aria-busy={isLoading}>
        {isLoading ? (
          <FilterItemsSkeleton hasAvatar={Boolean(renderLabel)} />
        ) : visibleItems.length > 0 ? (
          visibleItems.map((item) => (
            <label
              key={item.id}
              className="hover:bg-hover group flex cursor-pointer items-center
                justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CheckBox
                  checked={selectedIds.includes(item.id)}
                  onChange={() => toggle(item.id)}
                />
                {renderLabel?.(item)}
                <span
                  className="text-fg-secondary group-hover:text-fg truncate
                    text-sm"
                >
                  {item.name}
                </span>
              </div>
              {renderMeta(item)}
            </label>
          ))
        ) : (
          <p className="text-fg-muted py-1 text-sm">{emptyText}</p>
        )}

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-fg-muted hover:text-fg w-fit cursor-pointer text-sm"
          >
            {showAll ? "Show less" : `Show ${hiddenCount} more`}
          </button>
        )}
      </div>
    </div>
  );
}

export default function ReviewFiltersSidebar({
  services,
  team,
  isLoading,
  isError,
  filters,
  onChange,
}) {
  const isSticky = services.length + team.length <= 9;

  const teamItems = team.map((member) => ({
    ...member,
    ...toAvatar(member),
    name: formatShortName(member),
  }));

  return (
    <div className={`flex flex-col gap-8 ${isSticky ? "sticky top-20" : ""}`}>
      <FilterGroup
        title="Service"
        items={services}
        selectedIds={filters.serviceIds}
        onChange={(serviceIds) => onChange({ serviceIds })}
        searchPlaceholder="Search services"
        emptyText={isError ? "Couldn't load services" : "No services found"}
        isLoading={isLoading}
        renderMeta={(service) => (
          <span className="text-fg-muted shrink-0 text-sm">
            {service.review_count}
          </span>
        )}
      />

      <FilterGroup
        title="Team"
        items={teamItems}
        selectedIds={filters.employeeIds}
        onChange={(employeeIds) => onChange({ employeeIds })}
        searchPlaceholder="Search team"
        emptyText={
          isError ? "Couldn't load team members" : "No team members found"
        }
        isLoading={isLoading}
        renderLabel={(member) => (
          <Avatar
            styles="size-6! text-[10px]! shrink-0"
            img={member.img}
            initials={member.initials}
          />
        )}
        renderMeta={(member) => (
          <RatingSummary
            average={member.average_rating}
            styles="shrink-0 text-xs"
          >
            <span className="text-fg-muted">({member.review_count})</span>
          </RatingSummary>
        )}
      />
    </div>
  );
}
