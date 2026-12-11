"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Whether an element is on screen, give or take `margin` (CSS margin syntax, like "600px 0px"). With `stay`, it
 * stays true once it has been. A hidden element (display: none) counts as off screen.
 */
export function useOnScreen(ref: RefObject<HTMLElement | null>, margin: string, stay = false): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setOn(true);
          if (stay) seen.disconnect();
        } else if (!stay) {
          setOn(false);
        }
      },
      { rootMargin: margin }
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref, margin, stay]);
  return on;
}
