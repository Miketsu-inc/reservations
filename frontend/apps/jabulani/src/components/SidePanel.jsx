import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { useWindowSize } from "@reservations/lib";

export default function SidePanel({
  isOpen,
  onClose,
  onTransitionEnd,
  styles = "w-fit",
  children,
}) {
  const { isWindowSmall } = useWindowSize();

  return (
    <>
      <div
        className={`bg-bg-backdrop fixed inset-0 z-40 transition-opacity
          duration-200
          ${isOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`bg-bg border-border shadow-modal fixed top-0 right-0 z-50
          h-full transition-transform duration-200 ease-in-out
          ${isOpen ? "translate-x-0" : "translate-x-full"}
          ${isWindowSmall ? "w-full" : `border-l ${styles}`}`}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && !isOpen) {
            onTransitionEnd?.();
          }
        }}
      >
        {isOpen && !isWindowSmall && (
          <button
            onClick={onClose}
            className="border-border bg-bg text-fg-muted hover:text-fg
              shadow-overlay absolute top-4 -left-12 cursor-pointer rounded-full
              border p-1 transition-transform hover:scale-110"
            aria-label="Close panel"
          >
            <Icon icon={Cancel01Icon} styles="size-7 fill-fg" />
          </button>
        )}
        {children}
      </aside>
    </>
  );
}
