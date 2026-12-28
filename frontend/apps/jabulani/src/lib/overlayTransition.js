import { getBreakPoint, isSmallBreakPoint } from "@reservations/lib";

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
        !isSmallBreakPoint(getBreakPoint(window.innerWidth)) ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return false;
      }

      const router = getRouter();
      const from = getStaticData(router, fromLocation.pathname).overlay?.kind;
      const to = getStaticData(router, toLocation.pathname).overlay?.kind;
      const isBack =
        toLocation.state.__TSR_index < fromLocation.state.__TSR_index;

      // "form" slides up from the bottom, "page" slides in from the right
      if (from === "page" && (to !== "page" || isBack)) return ["page-close"];
      if (to === "page") return ["page-open"];
      if (from === to) return false;

      return [to ? "form-open" : "form-close"];
    },
  };
}

// Works for any pathname, also before its page has loaded
export function getStaticData(router, pathname) {
  const [routes] = router.getMatchedRoutes(pathname);
  return Object.assign({}, ...routes.map((route) => route.options.staticData));
}
