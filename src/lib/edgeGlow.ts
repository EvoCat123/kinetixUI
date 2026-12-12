"use client";

import { useEffect, type RefObject } from "react";

/** "box": the whole border of an element lights up near the pointer. "line": a thin vertical divider does. */
export type EdgeKind = "box" | "line";

interface EdgeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How close (px) the pointer has to come to a box before its border starts to light. */
export const BOX_REACH = 64;
/** How close (px), left or right, the pointer has to come to a line. */
export const LINE_REACH = 96;

/** How far (px) in from the nearest edge the stripe sits on a `data-edge-nearest` box when the pointer is deeper in. */
export const NEAREST_INSET = 40;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Where the stripe is centred, relative to the box's top left: the pointer itself. With `nearest`, a pointer deeper
 * inside the box than NEAREST_INSET is moved straight towards the edge closest to it, so a big card's border lights
 * wherever the pointer is on it, not only near its edges.
 */
export function glowPoint(rect: EdgeRect, x: number, y: number, nearest: boolean): { x: number; y: number } {
  let gx = x - rect.left;
  let gy = y - rect.top;
  if (!nearest || gx < 0 || gy < 0 || gx > rect.width || gy > rect.height) return { x: gx, y: gy };
  const left = gx;
  const right = rect.width - gx;
  const top = gy;
  const bottom = rect.height - gy;
  const closest = Math.min(left, right, top, bottom);
  if (closest <= NEAREST_INSET) return { x: gx, y: gy };
  if (closest === left) gx = NEAREST_INSET;
  else if (closest === right) gx = rect.width - NEAREST_INSET;
  else if (closest === top) gy = NEAREST_INSET;
  else gy = rect.height - NEAREST_INSET;
  return { x: gx, y: gy };
}

/** How strongly an edge lights (0–1) for a pointer at (x, y), in the same coordinates as the rect. */
export function edgeStrength(kind: EdgeKind, rect: EdgeRect, x: number, y: number): number {
  if (rect.width <= 0 && rect.height <= 0) return 0;
  if (kind === "line") {
    const withinSpan = y >= rect.top && y <= rect.top + rect.height;
    if (!withinSpan) return 0;
    return clamp01(1 - Math.abs(x - (rect.left + rect.width / 2)) / LINE_REACH);
  }
  const dx = Math.max(rect.left - x, 0, x - (rect.left + rect.width));
  const dy = Math.max(rect.top - y, 0, y - (rect.top + rect.height));
  return clamp01(1 - Math.hypot(dx, dy) / BOX_REACH);
}

/**
 * Lights the edge of every `[data-edge]` element inside `root` where the mouse is: a stripe of colour sits on the
 * border at the pointer and goes wherever it goes, and stays put when it stops. A box with `data-edge-nearest` also
 * lights the edge nearest the pointer while it is anywhere inside (see glowPoint). Its colour is the CSS variable
 * `--kx-glow`. The styles are in globals.css. Touch and pen don't light anything.
 */
export function useEdgeGlow(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = root.current;
    if (!host) return;

    let x = 0;
    let y = 0;
    let present = false;
    let raf = 0;

    const paint = () => {
      raf = 0;
      host.querySelectorAll<HTMLElement>("[data-edge]").forEach((el) => {
        const r = el.getBoundingClientRect();
        const kind: EdgeKind = el.dataset.edge === "line" ? "line" : "box";
        const on = present ? edgeStrength(kind, r, x, y) : 0;
        el.style.setProperty("--edge-on", on.toFixed(3));
        // Only move the stripe while it shows, so it fades out where the pointer left it.
        if (on > 0) {
          const at = glowPoint(r, x, y, kind === "box" && el.hasAttribute("data-edge-nearest"));
          el.style.setProperty("--edge-x", `${at.x.toFixed(1)}px`);
          el.style.setProperty("--edge-y", `${at.y.toFixed(1)}px`);
        }
      });
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      present = true;
      schedule();
    };
    const onOut = (e: PointerEvent) => {
      if (e.relatedTarget) return;
      present = false;
      schedule();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });
    // Scrolling moves the edges under a still pointer; capture catches the sidebars' own scrolling too.
    window.addEventListener("scroll", schedule, { passive: true, capture: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
    };
  }, [root]);
}
