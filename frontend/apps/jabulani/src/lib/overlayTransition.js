import { getBreakPoint } from "@reservations/lib";

// Without support for types the router would animate every navigation
const supportsTypes = window.CSS?.supports?.(
  "selector(:active-view-transition-type(a))"
);

let isAnimatedByBrowser = false;

// Safari animates the swipe back gesture itself. Capture, to run before the
// router handles the event.
window.addEventListener(
  "popstate",
  (event) => {
    isAnimatedByBrowser = Boolean(event.hasUAVisualTransition);
  },
  { capture: true }
);

export function overlayViewTransition(getRouter) {
  if (!supportsTypes) return undefined;

  return {
    types: ({ fromLocation, toLocation }) => {
      const skip = isAnimatedByBrowser;
      isAnimatedByBrowser = false;

      if (
        skip ||
        !fromLocation ||
        !["sm", "md"].includes(getBreakPoint(window.innerWidth)) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return false;
      }

      const router = getRouter();
      const wasOpen = isOverlay(router, fromLocation.pathname);
      const isOpen = isOverlay(router, toLocation.pathname);
      if (wasOpen === isOpen) return false;

      return [isOpen ? "overlay-open" : "overlay-close"];
    },
  };
}

export function isOverlay(router, pathname) {
  const [routes] = router.getMatchedRoutes(pathname);
  return routes.some((route) => route.options.staticData?.overlay);
}
