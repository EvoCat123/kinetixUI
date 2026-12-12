// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { animationCategories, inCategory, searchAnimations } from "@/lib/animationSearch";
import { ANIMATIONS, defaultConfig, toShaderValues } from "@/lib/animations";
import { BOX_REACH, LINE_REACH, NEAREST_INSET, edgeStrength, glowPoint } from "@/lib/edgeGlow";
import { DEFAULT_HOME_ACCENT, readHomeAccent, writeHomeAccent } from "@/lib/homeAccent";
import { stillValues } from "@/lib/hoverPlay";

describe("animation categories", () => {
  it("lists each shelf once, in gallery order", () => {
    expect(animationCategories(ANIMATIONS)).toEqual([
      "Backgrounds",
      "Nature",
      "Space",
      "Weather",
      "Retro",
      "Patterns",
      "Fractals",
    ]);
  });

  it("keeps every animation for no category, and only that shelf for one", () => {
    expect(inCategory(ANIMATIONS, null)).toEqual(ANIMATIONS);
    const nature = inCategory(ANIMATIONS, "Nature");
    expect(nature.length).toBeGreaterThan(1);
    expect(nature.every((a) => a.category === "Nature")).toBe(true);
    expect(inCategory(ANIMATIONS, "Space").map((a) => a.id)).toEqual(["event-horizon"]);
  });

  it("works with a search: a category narrows the search's matches", () => {
    const ids = searchAnimations(inCategory(ANIMATIONS, "Nature"), "glow").map((a) => a.id);
    expect(ids.every((id) => ANIMATIONS.find((a) => a.id === id)?.category === "Nature")).toBe(true);
    expect(searchAnimations(inCategory(ANIMATIONS, "Space"), "chrome")).toEqual([]);
  });
});

describe("searchAnimations", () => {
  it("returns every animation for an empty or blank search", () => {
    expect(searchAnimations(ANIMATIONS, "")).toEqual(ANIMATIONS);
    expect(searchAnimations(ANIMATIONS, "   ")).toEqual(ANIMATIONS);
  });

  it("matches the name, ignoring case", () => {
    expect(searchAnimations(ANIMATIONS, "CHROME").map((a) => a.id)).toEqual(["liquid-chrome"]);
  });

  it("matches the tagline and description too", () => {
    expect(searchAnimations(ANIMATIONS, "tunnel").map((a) => a.id)).toEqual(["hyperspeed-warp"]);
  });

  it("needs every word to match", () => {
    expect(searchAnimations(ANIMATIONS, "neon chrome")).toEqual([]);
    expect(searchAnimations(ANIMATIONS, "neon contour").map((a) => a.id)).toEqual(["neon-topography"]);
  });

  it("finds nothing for a word no animation has", () => {
    expect(searchAnimations(ANIMATIONS, "zebra")).toEqual([]);
  });
});

describe("edgeStrength", () => {
  const box = { left: 100, top: 100, width: 200, height: 100 };

  it("is full inside a box and fades out past its edge", () => {
    expect(edgeStrength("box", box, 150, 150)).toBe(1);
    expect(edgeStrength("box", box, 100 - BOX_REACH / 2, 150)).toBeCloseTo(0.5);
    expect(edgeStrength("box", box, 100 - BOX_REACH, 150)).toBe(0);
    expect(edgeStrength("box", box, 0, 0)).toBe(0);
  });

  const line = { left: 300, top: 0, width: 1, height: 800 };

  it("lights a line by how close the pointer is across it", () => {
    expect(edgeStrength("line", line, 300.5, 400)).toBe(1);
    expect(edgeStrength("line", line, 300.5 + LINE_REACH / 2, 400)).toBeCloseTo(0.5);
    expect(edgeStrength("line", line, 300.5 - LINE_REACH, 400)).toBe(0);
  });

  it("leaves a line dark past its ends", () => {
    expect(edgeStrength("line", line, 300, 900)).toBe(0);
  });

  it("leaves an element with no size dark", () => {
    expect(edgeStrength("box", { left: 0, top: 0, width: 0, height: 0 }, 0, 0)).toBe(0);
  });
});

describe("glowPoint", () => {
  const card = { left: 100, top: 100, width: 500, height: 700 };

  it("puts the stripe at the pointer on an ordinary box", () => {
    expect(glowPoint(card, 350, 450, false)).toEqual({ x: 250, y: 350 });
  });

  it("moves a deep pointer straight to the nearest edge on a nearest box", () => {
    // 100 from the left, 400 from the right, 250 from the top: the left edge lights, at the pointer's height.
    expect(glowPoint(card, 200, 350, true)).toEqual({ x: NEAREST_INSET, y: 250 });
    // 600 from the top, 100 from the bottom, 200+ from the sides: the bottom edge lights, below the pointer.
    expect(glowPoint(card, 360, 700, true)).toEqual({ x: 260, y: 700 - NEAREST_INSET });
  });

  it("leaves a pointer already near an edge, or outside, where it is", () => {
    expect(glowPoint(card, 120, 450, true)).toEqual({ x: 20, y: 350 });
    expect(glowPoint(card, 80, 450, true)).toEqual({ x: -20, y: 350 });
  });
});

describe("stillValues", () => {
  it("stops the clock and the drift but keeps the look", () => {
    const anim = ANIMATIONS[0];
    const values = toShaderValues(anim, defaultConfig(anim));
    const still = stillValues(values);
    expect(still.speed).toBe(0);
    expect(still.autopilot).toBe(false);
    expect(still.colors).toEqual(values.colors);
    expect(still.params).toEqual(values.params);
    expect(still.paused).toBe(values.paused);
  });
});

describe("home accent", () => {
  // Newer Node versions have a localStorage of their own that hides the test browser's, so use a plain one.
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("defaults to the homepage's first colour", () => {
    expect(readHomeAccent()).toBe(DEFAULT_HOME_ACCENT);
  });

  it("keeps the colour the homepage last wrote", () => {
    writeHomeAccent("#38BDF8");
    expect(readHomeAccent()).toBe("#38bdf8");
  });

  it("ignores anything that isn't a colour", () => {
    writeHomeAccent("not a colour");
    expect(readHomeAccent()).toBe(DEFAULT_HOME_ACCENT);
    window.localStorage.setItem("kinetixui:home-accent", "javascript:alert(1)");
    expect(readHomeAccent()).toBe(DEFAULT_HOME_ACCENT);
  });
});
