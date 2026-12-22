import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Button, Icon } from "@reservations/components";
import { Link } from "@tanstack/react-router";
import { createContext, forwardRef, useContext } from "react";
import { createPortal } from "react-dom";

export const BottomNavContext = createContext(null);

export function BottomNav({ tabs, onActionSlot }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-4 z-30 mx-auto flex max-w-lg
        items-center gap-2"
    >
      <ol
        className="bg-canvas border-border shadow-overlay flex h-16 flex-1
          items-center justify-around rounded-full border px-1.5"
      >
        {tabs.map((tab) => (
          <li key={tab.href}>
            <Link
              to={tab.href}
              data-active={tab.isActive || undefined}
              activeProps={{ "data-active": true }}
              className="text-fg-muted hover:text-fg data-active:bg-bg-raised
                data-active:text-fg data-active:shadow-card
                data-active:ring-border [&[data-active]>svg]:text-fg-primary
                flex h-13 min-w-14 flex-col items-center justify-center gap-0.5
                rounded-full px-2.5 text-[11px] font-medium data-active:ring-1"
            >
              <Icon icon={tab.icon} styles="size-5" />
              {tab.label}
            </Link>
          </li>
        ))}
      </ol>
      <div ref={onActionSlot} className="empty:hidden" />
    </nav>
  );
}

// renders the page's create button next to the bottom bar, nothing on desktop
export function BottomNavAction({ children }) {
  const slot = useContext(BottomNavContext);

  return slot ? createPortal(children, slot) : null;
}

export const BottomNavPlusButton = forwardRef(
  function BottomNavPlusButton(props, ref) {
    return (
      <Button
        ref={ref}
        variant="primary"
        aria-label="Create"
        styles="size-15 rounded-full! shadow-overlay"
        {...props}
      >
        <Icon icon={PlusSignIcon} styles="size-6" />
      </Button>
    );
  }
);
