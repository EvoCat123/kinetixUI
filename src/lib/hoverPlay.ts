"use client";

import { useEffect, useState } from "react";
import type { KxValues } from "@/lib/shaderRuntime";

/**
 * The look of an animation at rest: its clock glides to a stop (the runtime eases speed changes) and it stops
 * drifting on its own. Colours and shape still update, so changes show on the still frame.
 */
export function stillValues(values: KxValues): KxValues {
  return { ...values, speed: 0, autopilot: false };
}

/**
 * Plays an animation only while the pointer is over it (or it has keyboard focus). Phones and tablets can't hover,
 * so there it always plays.
 */
export function useHoverPlay() {
  const [hovered, setHovered] = useState(false);
  const [canHover, setCanHover] = useState(true);

  useEffect(() => {
    const query = window.matchMedia("(hover: hover)");
    setCanHover(query.matches);
    const onChange = (e: MediaQueryListEvent) => setCanHover(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return {
    playing: hovered || !canHover,
    bind: {
      onPointerEnter: () => setHovered(true),
      onPointerLeave: () => setHovered(false),
      onFocus: () => setHovered(true),
      onBlur: () => setHovered(false),
    },
  };
}
