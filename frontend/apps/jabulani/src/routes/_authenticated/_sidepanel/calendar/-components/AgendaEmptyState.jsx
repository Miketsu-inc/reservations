import { Calendar02Icon } from "@hugeicons/core-free-icons";
import { Button, Icon } from "@reservations/components";

export default function AgendaEmptyState({ isFiltered, onShowEveryone }) {
  return (
    <div
      className="flex h-full flex-col items-center justify-center px-6 pb-24
        text-center"
    >
      <span
        className="bg-bg-raised border-border shadow-card mb-5 flex size-12
          shrink-0 items-center justify-center rounded-xl border"
      >
        <Icon icon={Calendar02Icon} styles="text-fg-primary size-5" />
      </span>
      <p className="text-sm font-medium">Nothing scheduled this week</p>
      {isFiltered && (
        <>
          <p className="text-fg-muted mt-1 mb-4 text-sm">
            Other team members do have bookings.
          </p>
          <Button
            variant="secondary"
            styles="px-3 py-2 text-sm"
            buttonText="Show everyone"
            onClick={onShowEveryone}
          />
        </>
      )}
    </div>
  );
}
