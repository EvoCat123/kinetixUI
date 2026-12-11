import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NAV_ITEMS } from "@/lib/nav";

const appDir = fileURLToPath(new URL("../app", import.meta.url));

describe("NAV_ITEMS", () => {
  it("lists Animations, the eight interactive components and Wallpapers, in that order", () => {
    expect(NAV_ITEMS.map((n) => n.label)).toEqual([
      "Animations",
      "ScratchCard",
      "XRayLens",
      "PolaroidDevelop",
      "BubbleChat",
      "ShutterCard",
      "TapeDeck",
      "HeatTouch",
      "MagnetBoard",
      "Wallpapers",
    ]);
  });

  it("links only to pages that exist, so no header link is a 404", () => {
    for (const item of NAV_ITEMS) {
      expect(existsSync(`${appDir}${item.href}page.tsx`), item.href).toBe(true);
    }
  });

  it("has no pages left for the sections that were taken out", () => {
    for (const gone of ["slides-video", "palettes"]) {
      expect(existsSync(`${appDir}/${gone}/page.tsx`), gone).toBe(false);
    }
  });

  it("has unique ids and hrefs", () => {
    expect(new Set(NAV_ITEMS.map((n) => n.id)).size).toBe(NAV_ITEMS.length);
    expect(new Set(NAV_ITEMS.map((n) => n.href)).size).toBe(NAV_ITEMS.length);
  });
});
