import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useState } from "react";

// Covers the whole screen below lg, bottom bar included, and leaves the page's
// own layout alone from lg up. The route needs `staticData: { overlay: true }`
// for the open and close animations.
export function FormOverlay({ title, closeTo, children }) {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const [isScrolled, setIsScrolled] = useState(false);

  function close() {
    if (canGoBack) router.history.back();
    else router.navigate({ to: closeTo });
  }

  return (
    <div
      className="max-lg:bg-bg max-lg:fixed max-lg:inset-0 max-lg:z-40
        max-lg:flex max-lg:flex-col max-lg:[view-transition-name:form-overlay]
        lg:contents"
    >
      <header
        className={`${isScrolled ? "border-border" : "border-transparent"} flex
          shrink-0 items-center justify-between gap-4 border-b px-4 pt-4 pb-2
          transition-colors duration-150 lg:hidden`}
      >
        <h1 className="truncate text-xl font-semibold">{title}</h1>
        <button
          type="button"
          aria-label="Close"
          onClick={close}
          className="bg-bg-raised border-border shadow-card text-fg-muted
            hover:text-fg flex size-9 shrink-0 cursor-pointer items-center
            justify-center rounded-full border"
        >
          <Icon icon={Cancel01Icon} styles="size-5" />
        </button>
      </header>
      <div
        onScroll={(event) => setIsScrolled(event.currentTarget.scrollTop > 0)}
        className="max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col
          max-lg:overflow-y-auto max-lg:overscroll-contain lg:contents"
      >
        {children}
      </div>
    </div>
  );
}

// Goes last inside the form, which has to grow to fill the overlay
export function FormOverlayFooter({ children }) {
  return (
    <div
      className="max-lg:bg-bg-raised max-lg:border-border flex justify-end gap-2
        max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:-mx-4 max-lg:mt-auto
        max-lg:border-t max-lg:px-4 max-lg:pt-4
        max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      {children}
    </div>
  );
}
