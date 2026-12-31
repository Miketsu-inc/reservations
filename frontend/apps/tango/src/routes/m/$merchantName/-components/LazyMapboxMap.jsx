import { lazyRouteComponent } from "@tanstack/react-router";
import { Suspense, useState } from "react";

const MapboxMap = lazyRouteComponent(() => import("./MapboxMap"));

const LOAD_MARGIN = "100px";

// Mapbox is most of the app's code and the map is far down the page, so it only
// loads once the user scrolls close to it.
export default function LazyMapboxMap(props) {
  const [isNear, setIsNear] = useState(false);

  function observe(element) {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsNear(true);
      },
      { rootMargin: LOAD_MARGIN }
    );
    observer.observe(element);

    return () => observer.disconnect();
  }

  if (!isNear) return <Placeholder ref={observe} {...props} />;

  return (
    <Suspense fallback={<Placeholder {...props} />}>
      <MapboxMap {...props} />
    </Suspense>
  );
}

function Placeholder({ ref, styles, minHeight }) {
  return (
    <div
      ref={ref}
      className={`${styles} bg-bg-sunken rounded-lg`}
      style={{ minHeight }}
    />
  );
}
