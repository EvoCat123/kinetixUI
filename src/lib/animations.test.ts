import { describe, expect, it } from "vitest";
import {
  ANIMATIONS,
  COMMON_PARAMS,
  colorsChanged,
  defaultConfig,
  presetColors,
  snapToStep,
  toShaderValues,
} from "@/lib/animations";
import { KX_COLORS, KX_TRAIL } from "@/lib/shaderRuntime";
import { WAVE_THEMES } from "@/lib/themes";
import { PRELUDE } from "@/shaders/prelude";

describe("ANIMATIONS", () => {
  it("leaves out Gradient Waves, which is the homepage", () => {
    expect(ANIMATIONS.find((a) => a.id === "gradient-waves")).toBeUndefined();
  });

  it("ships batch 1: three shaders (Thermal LED Matrix was taken out)", () => {
    expect(ANIMATIONS.filter((a) => a.batch === 1).map((a) => a.name)).toEqual([
      "Liquid Chrome",
      "Neon Topography",
      "Hyperspeed Warp",
    ]);
    expect(ANIMATIONS.find((a) => a.id === "thermal-led")).toBeUndefined();
  });

  it("ships batch 2: nine scenes, patterns and fractals", () => {
    expect(ANIMATIONS.filter((a) => a.batch === 2).map((a) => a.name)).toEqual([
      "Cherry Blossom",
      "Event Horizon",
      "Mountain Mist",
      "Northern Lights",
      "Rain on Glass",
      "Firefly Forest",
      "Sunset Grid",
      "Halftone Pulse",
      "Julia Bloom",
    ]);
  });

  it("has unique ids and component names", () => {
    expect(new Set(ANIMATIONS.map((a) => a.id)).size).toBe(ANIMATIONS.length);
    expect(new Set(ANIMATIONS.map((a) => a.componentName)).size).toBe(ANIMATIONS.length);
  });

  it.each(ANIMATIONS.map((a) => [a.name, a] as const))("%s has four controls: speed plus one per shader slot", (_, a) => {
    expect(a.params).toHaveLength(4);
    expect(a.params.map((p) => p.slot).sort()).toEqual([0, 1, 2, "speed"].sort());
    expect(new Set(a.params.map((p) => p.key)).size).toBe(4);
    for (const p of a.params) {
      expect(p.min, p.key).toBeLessThan(p.max);
      expect(p.default, p.key).toBeGreaterThanOrEqual(p.min);
      expect(p.default, p.key).toBeLessThanOrEqual(p.max);
      expect(snapToStep(p.default, p), `${p.key} default sits on a step`).toBe(p.default);
      expect(Object.keys(COMMON_PARAMS), `${p.key} clashes with a shared control`).not.toContain(p.key);
      expect(["bg", "colors", "autopilot", "paused", "className", "style", "a", "t", "c", "auto", "pause"]).not.toContain(p.key);
    }
    expect(a.componentName).toMatch(/^[A-Z][A-Za-z0-9]*$/);
  });

  it.each(ANIMATIONS.map((a) => [a.name, a] as const))("%s has its own GLSL main on top of the shared prelude", (_, a) => {
    expect(a.frag.startsWith(PRELUDE)).toBe(true);
    expect(a.frag).toMatch(/void main\(\)/);
    expect(a.frag).toContain("kxFinish(");
    // Pasted into a template literal in the copied file.
    expect(a.frag).not.toContain("`");
    expect(a.frag).not.toContain("${");
  });

  it("gives each shader different code", () => {
    const bodies = ANIMATIONS.map((a) => a.frag.slice(PRELUDE.length));
    expect(new Set(bodies).size).toBe(bodies.length);
  });

  it("declares as many trail points in GLSL as the runtime sends", () => {
    expect(PRELUDE).toContain(`uniform vec3 u_trail[${KX_TRAIL}];`);
  });

  it("declares every colour uniform the runtime sends", () => {
    for (let i = 1; i <= KX_COLORS; i++) expect(PRELUDE).toContain(`uniform vec3 u_c${i};`);
  });
});

describe("colours", () => {
  it.each(ANIMATIONS.map((a) => [a.name, a] as const))("%s names every colour each preset gives it", (_, a) => {
    expect(a.colorLabels.length - 1, "more colours than the runtime sends").toBeLessThanOrEqual(KX_COLORS);
    expect(new Set(a.colorLabels).size).toBe(a.colorLabels.length);
    for (const t of WAVE_THEMES) {
      const { colors } = presetColors(a, t.id);
      expect(colors, t.id).toHaveLength(a.colorLabels.length - 1);
      for (const c of colors) expect(c, t.id).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it.each(ANIMATIONS.map((a) => [a.name, a] as const))("%s draws with every colour it offers", (_, a) => {
    const body = a.frag.slice(PRELUDE.length);
    expect(body).toMatch(/u_bg/);
    for (let i = 1; i < a.colorLabels.length; i++) expect(body, a.colorLabels[i]).toContain(`u_c${i}`);
  });

  it("gives Liquid Chrome's glints and Hyperspeed Warp's stars their own colour", () => {
    const chrome = ANIMATIONS.find((a) => a.id === "liquid-chrome")!;
    const warp = ANIMATIONS.find((a) => a.id === "hyperspeed-warp")!;
    expect(chrome.colorLabels.at(-1)).toBe("Glint");
    expect(defaultConfig(chrome).colors.at(-1)).toBe("#ffffff");
    expect(warp.colorLabels.at(-1)).toBe("Stars");
    expect(defaultConfig(warp, "ocean").colors).toEqual(["#1d4ed8", "#38bdf8", "#e0f2fe", "#e0f2fe"]);
  });

  it("notices when any colour, extras included, moves off the preset", () => {
    const chrome = ANIMATIONS.find((a) => a.id === "liquid-chrome")!;
    const cfg = defaultConfig(chrome);
    expect(colorsChanged(chrome, cfg)).toBe(false);
    cfg.colors = [...cfg.colors.slice(0, -1), "#ff0000"];
    expect(colorsChanged(chrome, cfg)).toBe(true);
  });
});

describe("toShaderValues", () => {
  it("routes each control to the slot its shader reads", () => {
    const topo = ANIMATIONS.find((a) => a.id === "neon-topography")!;
    const cfg = defaultConfig(topo);
    cfg.params = { levels: 20, scale: 2, speed: 0.7, glow: 1.5 };
    const v = toShaderValues(topo, cfg);
    expect(v.speed).toBe(0.7);
    expect(v.params).toEqual([20, 2, 1.5]);
  });
});

describe("snapToStep", () => {
  it("rounds to the step without float noise and stays in range", () => {
    expect(snapToStep(0.30000000000000004, { min: 0, max: 1, step: 0.01 })).toBe(0.3);
    expect(snapToStep(99, { min: 4, max: 40, step: 1 })).toBe(40);
    expect(snapToStep(0.123, { min: 0, max: 2, step: 0.05 })).toBe(0.1);
  });
});
