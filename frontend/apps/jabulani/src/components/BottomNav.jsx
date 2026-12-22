import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Button, Icon } from "@reservations/components";
import { Link, useRouterState } from "@tanstack/react-router";
import { createContext, forwardRef, useContext } from "react";
import { createPortal } from "react-dom";

export const BottomNavContext = createContext(null);

export function BottomNav({ tabs, hasAction, onActionSlot }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeIndex = tabs.findIndex(
    (tab) => tab.isActive ?? pathname.startsWith(tab.href)
  );

  return (
    <nav
      aria-label="Main"
      className="animate-in fade-in slide-in-from-bottom-6 fixed inset-x-3
        bottom-4 z-30 mx-auto flex max-w-lg items-center duration-500 ease-out
        motion-reduce:animate-none"
    >
      <ol
        className="bg-canvas border-border shadow-overlay relative flex h-16
          flex-1 rounded-full border p-1"
      >
        {activeIndex !== -1 && (
          <span
            aria-hidden="true"
            className="bg-bg-raised shadow-card ring-border absolute inset-y-1
              left-1 rounded-full ring-1 transition-transform duration-300
              ease-out motion-reduce:transition-none"
            style={{
              width: `calc((100% - 0.5rem) / ${tabs.length})`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        )}
        {tabs.map((tab, index) => (
          <li key={tab.href} className="relative flex-1">
            <Link
              to={tab.href}
              aria-current={index === activeIndex ? "page" : undefined}
              className="text-fg-muted hover:text-fg aria-[current=page]:text-fg
                [&[aria-current=page]>svg]:text-fg-primary flex h-full flex-col
                items-center justify-center gap-0.5 rounded-full text-[11px]
                font-medium transition-colors"
            >
              <Icon icon={tab.icon} styles="size-5 transition-colors" />
              {tab.label}
            </Link>
          </li>
        ))}
      </ol>
      <div
        className={`${
          hasAction
            ? "ml-2 w-15 scale-100 opacity-100"
            : "pointer-events-none ml-0 w-0 scale-50 opacity-0"
          } relative h-15 shrink-0 transition-[width,margin,scale,opacity]
          duration-300 ease-out motion-reduce:transition-none`}
      >
        {/* stands in until the page renders its own button over it */}
        <BottomNavPlusButton aria-hidden="true" tabIndex={-1} />
        <div ref={onActionSlot} className="absolute inset-0 empty:hidden" />
      </div>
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
        styles="size-15 rounded-full! shadow-overlay transition-transform
          active:scale-90"
        {...props}
      >
        <Icon icon={PlusSignIcon} styles="size-6" />
      </Button>
    );
  }
);
