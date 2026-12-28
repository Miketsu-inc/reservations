import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { useCloseOverlay } from "@reservations/jabulani/lib";
import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";

const ActionSlotContext = createContext(undefined);

// Drawn by the mobile layout for routes with an overlay in their staticData
export function PageOverlay({ kind, title, children }) {
  const close = useCloseOverlay();
  const [actionSlot, setActionSlot] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const isPage = kind === "page";

  return (
    <ActionSlotContext value={actionSlot}>
      <div
        className="group bg-bg fixed inset-0 z-40 flex flex-col
          [view-transition-name:page-overlay]"
      >
        <header
          className={`${isScrolled ? "border-border" : "border-transparent"}
            flex shrink-0 items-center gap-3 border-b px-4 pt-4 pb-2
            transition-colors duration-150
            group-has-data-sticky-tabs:border-transparent`}
        >
          <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">
            {title}
          </h1>
          <button
            type="button"
            aria-label={isPage ? "Back" : "Close"}
            onClick={close}
            className={`${isPage ? "order-first" : ""} bg-bg-raised
              border-border shadow-card text-fg-muted hover:text-fg flex size-9
              shrink-0 cursor-pointer items-center justify-center rounded-full
              border`}
          >
            <Icon
              icon={isPage ? ArrowLeft01Icon : Cancel01Icon}
              styles="size-5"
            />
          </button>
        </header>
        <div
          onScroll={(event) => setIsScrolled(event.currentTarget.scrollTop > 0)}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto
            overscroll-contain"
        >
          {children}
        </div>
        <div
          ref={setActionSlot}
          className="bg-bg-raised border-border flex shrink-0 flex-col gap-2
            border-t px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]
            empty:hidden"
        />
      </div>
    </ActionSlotContext>
  );
}

// Moves to the bottom bar of the overlay, and stays in place without one. A
// submit button needs the `form` attribute, since it leaves the form.
export function OverlayAction({ children }) {
  const slot = useContext(ActionSlotContext);

  if (slot === undefined) return children;
  return slot && createPortal(children, slot);
}
