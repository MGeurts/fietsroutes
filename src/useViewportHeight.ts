import { useLayoutEffect, useState } from "react";

const visibleHeight = () =>
  Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);

/** Android browser/PWA chrome can obscure the bottom of a CSS viewport. */
export function useViewportHeight() {
  const [height, setHeight] = useState(visibleHeight);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      // Pinch zoom should magnify the page without rearranging its navigation.
      if (!window.visualViewport || window.visualViewport.scale === 1) {
        setHeight(visibleHeight());
      }
    };
    update();
    window.addEventListener("resize", update);
    viewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("resize", update);
    };
  }, []);
  return height;
}
