import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Button, Icon } from "@reservations/components";
import { Link } from "@tanstack/react-router";
import { createContext, forwardRef, useContext, useState } from "react";
import { createPortal } from "react-dom";

export const BottomNavContext = createContext(null);

// width of the create button plus its gap, in px
const ACTION_SPACE = 68;

// The bar is laid out at its narrow width (room left for the create button) and
// only ever moves with translate, scale and opacity. Those keep animating on the
// compositor while the main thread is busy rendering the page being opened,
// where width or position changes would freeze and jump.
export function BottomNav({
  tabs,
  activeIndex,
  hasAction,
  isHidden,
  onActionSlot,
}) {
  // Form pages have no create button, so the bar would stretch while sliding
  // away. It keeps its shape while hidden and takes the next page's shape with
  // no transition as it comes back, so it only ever moves straight up or down.
  const [shown, setShown] = useState({ activeIndex, hasAction });
  const [wasHidden, setWasHidden] = useState(isHidden);
  const [isRevealing, setIsRevealing] = useState(false);

  if (wasHidden !== isHidden) {
    setWasHidden(isHidden);
    setIsRevealing(!isHidden);
  }
  if (
    !isHidden &&
    (shown.activeIndex !== activeIndex || shown.hasAction !== hasAction)
  ) {
    setShown({ activeIndex, hasAction });
  }

  const settle = (event) => {
    if (event.target === event.currentTarget) {
      setIsRevealing(false);
    }
  };

  return (
    <nav
      aria-label="Main"
      inert={isHidden}
      onTransitionEnd={settle}
      style={{ "--spare": `${shown.hasAction ? 0 : ACTION_SPACE}px` }}
      className={`${isHidden ? "translate-y-[calc(100%+2rem)] ease-in" : "translate-y-0 ease-out"}
        ${isRevealing ? "**:transition-none" : ""} animate-in
        slide-in-from-bottom-full fixed inset-x-3 bottom-4 z-30 mx-auto flex
        max-w-lg items-center transition-[translate] duration-200
        motion-reduce:animate-none motion-reduce:transition-none`}
    >
      <div
        className="relative h-16 flex-1"
        style={{ marginRight: ACTION_SPACE }}
      >
        <StretchPill
          stretch="var(--spare)"
          styles="drop-shadow-overlay"
          outerStyles="bg-border"
          innerStyles="bg-canvas"
        />
        <ol className="relative flex h-full p-1">
          {shown.activeIndex !== -1 && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 transition-[translate]
                duration-200 ease-out motion-reduce:transition-none"
              style={{
                width: `calc((100% - 0.5rem) / ${tabs.length})`,
                translate: `calc(${shown.activeIndex * 100}% + var(--spare) * ${shown.activeIndex / tabs.length})`,
              }}
            >
              <StretchPill
                stretch={`calc(var(--spare) / ${tabs.length})`}
                outerStyles="bg-border"
                innerStyles="bg-bg-raised"
                slidingStyles="shadow-card"
              />
            </span>
          )}
          {tabs.map((tab, index) => (
            <li
              key={tab.href}
              className="relative flex-1 transition-[translate] duration-200
                ease-out motion-reduce:transition-none"
              style={{
                translate: `calc(var(--spare) * ${(index + 0.5) / tabs.length})`,
              }}
            >
              <Link
                to={tab.href}
                aria-current={index === shown.activeIndex ? "page" : undefined}
                className="text-fg-muted hover:text-fg
                  aria-[current=page]:text-fg
                  [&[aria-current=page]>svg]:text-fg-primary flex h-full
                  flex-col items-center justify-center gap-0.5 rounded-full
                  text-[11px] font-medium"
              >
                <Icon icon={tab.icon} styles="size-5" />
                {tab.label}
              </Link>
            </li>
          ))}
        </ol>
      </div>
      {/* rides along with the bar's right end, so it grows in from the side
          without ever overlapping the bar */}
      <div
        className={`${
          shown.hasAction
            ? "scale-100 opacity-100"
            : "pointer-events-none scale-40 opacity-0"
          } absolute right-0 size-15 origin-left
          transition-[translate,scale,opacity] duration-200 ease-out
          motion-reduce:transition-none
          [&:has(>div:not(:empty))>button]:invisible`}
        style={{ translate: "var(--spare)" }}
      >
        {/* stands in until the page renders its own button over it, then hides
            so it doesn't show around the real one while that is pressed */}
        <BottomNavPlusButton aria-hidden="true" tabIndex={-1} />
        <div ref={onActionSlot} className="absolute inset-0 empty:hidden" />
      </div>
    </nav>
  );
}

// Two overlapping pills, the second one slid right by `stretch`, read as one
// pill that is `stretch` wider, so its width animates through translate alone.
// The outer pair draws the border, the inset inner pair hides where they overlap.
// Box shadows would double up where they overlap, so shadow the whole shape
// with a drop-shadow, or only the sliding pill when it barely moves.
function StretchPill({
  stretch,
  styles = "",
  outerStyles,
  innerStyles,
  slidingStyles = "",
}) {
  const slide = `transition-[translate] duration-200 ease-out
    motion-reduce:transition-none`;

  return (
    <span aria-hidden="true" className={`${styles} absolute inset-0`}>
      <span className={`${outerStyles} absolute inset-0 rounded-full`} />
      <span
        className={`${outerStyles} ${slidingStyles} ${slide} absolute inset-0
          rounded-full`}
        style={{ translate: stretch }}
      />
      <span className={`${innerStyles} absolute inset-px rounded-full`} />
      <span
        className={`${innerStyles} ${slide} absolute inset-px rounded-full`}
        style={{ translate: stretch }}
      />
    </span>
  );
}

// below lg the page's create control moves next to the bottom bar, children
// gets whether it is floating there
export function CreateAction({ children }) {
  const slot = useContext(BottomNavContext);

  return slot ? createPortal(children(true), slot) : children(false);
}

export function CreateButton({ label, onClick }) {
  return (
    <CreateAction>
      {(isFloating) =>
        isFloating ? (
          <BottomNavPlusButton onClick={onClick} aria-label={label} />
        ) : (
          <Button
            variant="primary"
            onClick={onClick}
            styles="py-2.5 pr-3 pl-2.5 text-sm w-fit md:py-2"
            buttonText="New"
          >
            <Icon icon={PlusSignIcon} styles="size-4 mr-1.5" />
          </Button>
        )
      }
    </CreateAction>
  );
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
