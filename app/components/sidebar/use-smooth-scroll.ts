import { useEffect, type RefObject } from "react";
import LocomotiveScroll from "locomotive-scroll";

/** Eases wheel and trackpad scrolling inside a scrollable sidebar panel. */
export function useSmoothScroll(panelRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const scroll = new LocomotiveScroll({
      // Started below, because auto-start would still run after an early destroy.
      autoStart: false,
      lenisOptions: {
        wrapper: panel,
        content: panel,
        // Lists and text boxes inside the panel keep their own scrolling.
        allowNestedScroll: true,
        // Measure on every scroll, because messages and layers change the height.
        naiveDimensions: true,
      },
    });
    const frame = requestAnimationFrame(() => scroll.start());

    return () => {
      cancelAnimationFrame(frame);
      scroll.destroy();
    };
  }, [panelRef]);
}
