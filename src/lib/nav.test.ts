import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NAV_ITEMS } from "@/lib/nav";

const appDir = fileURLToPath(new URL("../app", import.meta.url));
/** The app folder and its route groups, such as (studio): a page in any of them is served at the same path. */
const pageRoots = [appDir, ...readdirSync(appDir).filter((d) => /^\(.+\)$/.test(d)).map((d) => `${appDir}/${d}`)];
const hasPage = (href: string) => pageRoots.some((root) => existsSync(`${root}${href}page.tsx`));

describe("NAV_ITEMS", () => {
  it("is Components (every animation and interactive component in one gallery), the Lab, then Docs", () => {
    expect(NAV_ITEMS.map((n) => n.label)).toEqual(["Components", "Lab", "Docs"]);
  });

  it("links only to pages that exist, so no header link is a 404", () => {
    for (const item of NAV_ITEMS) {
      expect(hasPage(item.href), item.href).toBe(true);
    }
  });

  it("has no pages left for the sections that were taken out", () => {
    const gone = [
      "slides-video",
      "palettes",
      // The kinds of component are sections of the Components gallery now, not pages of their own.
      "scratch-card",
      "x-ray-lens",
      "polaroid-develop",
      "bubble-chat",
      "shutter-card",
      "tape-deck",
      "heat-touch",
      "magnet-board",
      "wallpapers",
    ];
    for (const page of gone) {
      expect(hasPage(`/${page}/`), page).toBe(false);
    }
  });

  it("has unique ids and hrefs", () => {
    expect(new Set(NAV_ITEMS.map((n) => n.id)).size).toBe(NAV_ITEMS.length);
    expect(new Set(NAV_ITEMS.map((n) => n.href)).size).toBe(NAV_ITEMS.length);
  });
});
