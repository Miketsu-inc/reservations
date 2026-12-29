import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { useCloseOverlay } from "@reservations/jabulani/lib";
import { createContext, useContext, useState } from "react";
import { createPortal } from "react-dom";
import "./PageOverlay.css";

const OverlaySlotsContext = createContext(null);

export function PageOverlay({ kind, title, children }) {
  const close = useCloseOverlay();
  const [tabsSlot, setTabsSlot] = useState(null);
  const [actionSlot, setActionSlot] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const isPage = kind === "page";

  return (
    <OverlaySlotsContext value={{ tabsSlot, actionSlot }}>
      <div
        className="bg-bg fixed inset-0 z-40 flex flex-col
          [view-transition-name:page-overlay]"
      >
        <header
          className={`${isScrolled ? "border-border" : "border-transparent"}
            shrink-0 border-b transition-colors duration-150`}
        >
          <div className="flex items-center gap-3 p-4">
            <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">
              {title}
            </h1>
            <button
              type="button"
              aria-label={isPage ? "Back" : "Close"}
              onClick={close}
              className={`${isPage ? "order-first" : ""} bg-bg-raised
                border-border shadow-card text-fg-muted hover:text-fg flex
                size-9 shrink-0 cursor-pointer items-center justify-center
                rounded-full border`}
            >
              <Icon
                icon={isPage ? ArrowLeft01Icon : Cancel01Icon}
                styles="size-5"
              />
            </button>
          </div>
          <div ref={setTabsSlot} className="-mt-2 empty:hidden" />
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
    </OverlaySlotsContext>
  );
}

export function OverlayTabs({ children }) {
  const slots = useContext(OverlaySlotsContext);

  if (!slots) return children;
  return slots.tabsSlot && createPortal(children, slots.tabsSlot);
}

// A submit button in here needs the `form` attribute, the portal moves it out
// of its form
export function OverlayAction({ children }) {
  const slots = useContext(OverlaySlotsContext);

  if (!slots) return children;
  return slots.actionSlot && createPortal(children, slots.actionSlot);
}
