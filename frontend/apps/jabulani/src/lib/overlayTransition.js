import { getBreakPoint, isSmallBreakPoint } from "@reservations/lib";

const supportsTypes = window.CSS?.supports?.(
  "selector(:active-view-transition-type(a))"
);

let isAnimatedByBrowser = false;

// Safari animates the swipe back itself. Capture runs before the router's handler.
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
      if (from === to) return false;

      if (from === "page") return ["page-close"];
      if (to === "page") return ["page-open"];

      return [to ? "form-open" : "form-close"];
    },
  };
}

export function getStaticData(router, pathname) {
  const matches = router.matchRoutes(pathname, {});
  return Object.assign({}, ...matches.map((match) => match.staticData));
}
