import { Icon } from "@reservations/components";

// a size container, so the content tightens to the space the card has left
// instead of overflowing it; the parent has to give it a height
export default function EmptyState({ icon, title, text }) {
  return (
    <div className="@container-size flex flex-1 overflow-hidden">
      <div
        className="flex flex-1 flex-col items-center justify-center px-6 py-8
          text-center [@container(height<16rem)]:py-4"
      >
        <span
          className="bg-bg-raised border-border shadow-card mb-5 flex size-12
            shrink-0 items-center justify-center rounded-xl border
            [@container(height<16rem)]:mb-3"
        >
          <Icon icon={icon} styles="text-fg-primary size-5" />
        </span>
        <p className="text-sm font-medium">{title}</p>
        {text && (
          <p
            className="text-fg-muted mt-1 max-w-72 text-sm text-balance
              [@container(height<11rem)]:hidden"
          >
            {text}
          </p>
        )}
      </div>
    </div>
  );
}
