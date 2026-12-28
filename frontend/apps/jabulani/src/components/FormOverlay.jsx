import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@reservations/components";
import { useCanGoBack, useRouter } from "@tanstack/react-router";
import { useState } from "react";

// Covers the whole screen below lg, bottom bar included, and leaves the page's
// own layout alone from lg up. The route needs `staticData: { overlay }`, "form"
// or "page", for the open and close animations.
//
// isSubPage swaps the X for a back arrow. Pass hasTabs when the content starts
// with its own sticky bar, which already draws the line under the header.
export function FormOverlay({
  title,
  closeTo,
  isSubPage = false,
  hasTabs = false,
  children,
}) {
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
        className={`${isScrolled && !hasTabs ? "border-border" : "border-transparent"}
          flex shrink-0 items-center gap-3 border-b px-4 pt-4 pb-2
          transition-colors duration-150 lg:hidden`}
      >
        <h1 className="min-w-0 flex-1 truncate text-xl font-semibold">
          {title}
        </h1>
        <button
          type="button"
          aria-label={isSubPage ? "Back" : "Close"}
          onClick={close}
          className={`${isSubPage ? "order-first" : ""} bg-bg-raised
            border-border shadow-card text-fg-muted hover:text-fg flex size-9
            shrink-0 cursor-pointer items-center justify-center rounded-full
            border`}
        >
          <Icon
            icon={isSubPage ? ArrowLeft01Icon : Cancel01Icon}
            styles="size-5"
          />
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

// Goes last inside content with px-4, which has to grow to fill the overlay
export function FormOverlayFooter({ styles = "", children }) {
  return (
    <div
      className={`${styles} max-lg:bg-bg-raised max-lg:border-border flex
        justify-end gap-2 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:-mx-4
        max-lg:mt-auto max-lg:border-t max-lg:px-4 max-lg:pt-4
        max-lg:pb-[calc(1rem+env(safe-area-inset-bottom))]`}
    >
      {children}
    </div>
  );
}
