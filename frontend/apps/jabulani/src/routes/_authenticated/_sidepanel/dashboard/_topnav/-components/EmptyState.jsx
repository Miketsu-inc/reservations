import { Button, Icon } from "@reservations/components";
import { Link } from "@tanstack/react-router";

// a size container, so the content tightens to the space the card has left
// instead of overflowing it; the parent has to give it a height
export default function EmptyState({ icon, title, text, action, preview }) {
  return (
    <div className="[container-type:size] relative flex flex-1 overflow-hidden">
      {preview && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0
            mask-[linear-gradient(to_bottom,black,transparent_90%)] opacity-50"
        >
          {preview}
        </div>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0
          bg-[radial-gradient(closest-side,var(--color-bg-raised)_60%,transparent)]"
      />
      <div
        className="relative flex flex-1 flex-col items-center justify-center
          px-6 py-8 text-center [@container(height<16rem)]:py-4"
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
        {action && (
          <Link
            to={action.to}
            search={action.search}
            className="mt-4 [@container(height<16rem)]:mt-3"
          >
            <Button
              variant="secondary"
              styles="px-3 py-1.5 text-sm font-medium"
              buttonText={action.label}
            />
          </Link>
        )}
      </div>
    </div>
  );
}
