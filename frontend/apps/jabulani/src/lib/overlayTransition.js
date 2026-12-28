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
      const from = getOverlay(router, fromLocation.pathname);
      const to = getOverlay(router, toLocation.pathname);
      const isBack =
        toLocation.state.__TSR_index < fromLocation.state.__TSR_index;

      if (from === "page" && (!to || isBack)) return ["page-close"];
      if (to === "page") return ["page-open"];
      if (from === to) return false;

      return [to ? "form-open" : "form-close"];
    },
  };
}

// "form" slides up from the bottom, "page" slides in from the right
export function getOverlay(router, pathname) {
  const [routes] = router.getMatchedRoutes(pathname);
  return routes.findLast((route) => route.options.staticData?.overlay)?.options
    .staticData.overlay;
}
