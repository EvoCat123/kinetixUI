/** The Lab's starting scenes. Each builds a fresh scene, with new ids, every time it is picked. */

import {
  DEFAULT_ADJUST,
  DEFAULT_BG,
  makeShape,
  type AnimKind,
  type LabBackground,
  type LabScene,
  type LabShape,
  type Paint,
  type ShapeKind,
} from "@/lib/lab/scene";

export interface LabTemplate {
  id: string;
  name: string;
  /** What kind of start it is, for the filter. */
  group: "Basics" | "Backgrounds" | "Scenes" | "Motion";
  build: () => LabScene;
}

const solid = (a: string): Paint => ({ type: "solid", a, b: a, angle: 90 });
const linear = (a: string, b: string, angle = 90): Paint => ({ type: "linear", a, b, angle });
const radial = (a: string, b: string): Paint => ({ type: "radial", a, b, angle: 0 });
const anim = (kind: AnimKind, speed = 1, amount = 1, delay = 0, reverse = false) => ({ kind, speed, amount, delay, reverse });
const bg = (part: Partial<LabBackground>): LabBackground => ({ ...DEFAULT_BG, ...part });
const S = (kind: ShapeKind, part: Partial<LabShape>) => makeShape(kind, part);
const scene = (b: LabBackground, shapes: LabShape[]): LabScene => ({ bg: b, shapes, adjust: { ...DEFAULT_ADJUST } });

/** Repeatable 0–1 numbers, so a template looks the same every time. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const LAB_TEMPLATES: LabTemplate[] = [
  /* -------------------------------------------------------------- Basics */
  {
    id: "blank",
    name: "Blank",
    group: "Basics",
    build: () => scene(bg({}), []),
  },
  {
    id: "single-shape",
    name: "One shape",
    group: "Basics",
    build: () =>
      scene(bg({ type: "radial", a: "#1b1830", b: "#0d0c12" }), [
        S("rect", { name: "Card", w: 300, h: 300, roundness: 0.3, fill: linear("#4f7cff", "#a78bfa", 135), glow: 24, glowColor: "#6b7cff", anim: anim("float", 0.8) }),
      ]),
  },
  {
    id: "bauhaus",
    name: "Bauhaus",
    group: "Basics",
    build: () =>
      scene(bg({ a: "#f1e9da" }), [
        S("rect", { name: "Block", x: 360, y: 400, w: 300, h: 300, fill: solid("#1d4fd8") }),
        S("ellipse", { name: "Sun", x: 700, y: 300, w: 280, h: 280, fill: solid("#f2b705"), anim: anim("float", 0.6, 0.6) }),
        S("triangle", { name: "Peak", x: 860, y: 480, w: 300, h: 260, fill: solid("#e63922"), anim: anim("wobble", 0.5, 0.4) }),
        S("pie", { name: "Half", x: 520, y: 600, w: 220, h: 220, points: 180, rotation: -90, fill: solid("#111111") }),
        S("line", { name: "Rule", x: 600, y: 120, w: 700, h: 10, fill: solid("#111111"), strokeWidth: 8 }),
      ]),
  },
  {
    id: "mono",
    name: "Minimal mono",
    group: "Basics",
    build: () =>
      scene(bg({ a: "#0a0a0a", pattern: "grid", patternSize: 60, patternOpacity: 0.06 }), [
        S("rect", { name: "Square", x: 480, y: 375, w: 220, h: 220, fill: { ...solid("#ffffff"), type: "none" }, stroke: "#ffffff", strokeWidth: 3, anim: anim("spin", 0.25) }),
        S("ellipse", { name: "Dot", x: 720, y: 375, w: 180, h: 180, fill: solid("#ffffff"), anim: anim("pulse", 0.5, 0.6) }),
        S("line", { name: "Line", x: 600, y: 560, w: 480, h: 4, fill: solid("#ffffff"), strokeWidth: 2, opacity: 0.4 }),
      ]),
  },
  {
    id: "shapes-sampler",
    name: "Shape sampler",
    group: "Basics",
    build: () => {
      const kinds: [ShapeKind, Partial<LabShape>][] = [
        ["star", {}],
        ["polygon", { points: 6 }],
        ["heart", {}],
        ["blob", {}],
        ["flower", {}],
        ["gear", { roundness: 0.1 }],
        ["crescent", {}],
        ["cross", { roundness: 0.3 }],
      ];
      const colors = ["#ff6b6b", "#ffb84d", "#ffe066", "#69db7c", "#4dabf7", "#9775fa", "#f783ac", "#63e6be"];
      return scene(
        bg({ a: "#14121b", pattern: "dots", patternSize: 28, patternOpacity: 0.1 }),
        kinds.map(([kind, part], i) =>
          S(kind, { x: 210 + (i % 4) * 260, y: 230 + Math.floor(i / 4) * 290, w: 170, h: 170, fill: solid(colors[i]), anim: anim("wobble", 0.6, 0.5, i * 0.2), ...part })
        )
      );
    },
  },
  {
    id: "badge",
    name: "Badge",
    group: "Basics",
    build: () =>
      scene(bg({ type: "radial", a: "#2a1a3d", b: "#0f0b16" }), [
        S("star", { name: "Burst", w: 380, h: 380, points: 20, inner: 0.82, roundness: 0.1, fill: linear("#ffd43b", "#ff922b", 90), anim: anim("spin", 0.15) }),
        S("ellipse", { name: "Disc", w: 260, h: 260, fill: linear("#e8590c", "#c2255c", 135), stroke: "#fff4e6", strokeWidth: 6, dash: "dashed" }),
        S("star", { name: "Star", w: 130, h: 130, fill: solid("#fff4e6"), anim: anim("pulse", 0.8, 0.8) }),
      ]),
  },

  /* --------------------------------------------------------- Backgrounds */
  {
    id: "sunset-orbs",
    name: "Sunset orbs",
    group: "Backgrounds",
    build: () =>
      scene(bg({ type: "linear", a: "#2b1055", b: "#d53369", angle: 100 }), [
        S("ellipse", { name: "Orb 1", x: 320, y: 260, w: 420, h: 420, fill: radial("#ffb36b", "#ff5e62"), blur: 40, opacity: 0.85, blend: "screen", anim: anim("drift", 0.4, 1.4) }),
        S("ellipse", { name: "Orb 2", x: 860, y: 480, w: 520, h: 520, fill: radial("#ff9a9e", "#a1257b"), blur: 50, opacity: 0.8, blend: "screen", anim: anim("drift", 0.3, 1.6, 1, true) }),
        S("ellipse", { name: "Orb 3", x: 640, y: 160, w: 260, h: 260, fill: radial("#fde68a", "#f59e0b"), blur: 30, opacity: 0.7, blend: "screen", anim: anim("float", 0.5, 1.2) }),
      ]),
  },
  {
    id: "aurora",
    name: "Aurora",
    group: "Backgrounds",
    build: () =>
      scene(bg({ type: "linear", a: "#020617", b: "#0b1d3a", angle: 90 }), [
        S("wave", { name: "Band 1", x: 600, y: 300, w: 1500, h: 260, points: 2, inner: 0.4, fill: linear("#22d3ee", "#34d399", 0), blur: 36, opacity: 0.7, blend: "screen", anim: anim("drift", 0.25, 1.5) }),
        S("wave", { name: "Band 2", x: 600, y: 380, w: 1500, h: 220, points: 3, inner: 0.5, fill: linear("#a78bfa", "#22d3ee", 0), blur: 44, opacity: 0.6, blend: "screen", anim: anim("drift", 0.2, 1.8, 2, true) }),
        S("wave", { name: "Band 3", x: 600, y: 250, w: 1500, h: 160, points: 2, inner: 0.6, fill: linear("#34d399", "#f0abfc", 0), blur: 30, opacity: 0.45, blend: "screen", anim: anim("float", 0.3, 1.2) }),
      ]),
  },
  {
    id: "mesh",
    name: "Gradient mesh",
    group: "Backgrounds",
    build: () =>
      scene(bg({ a: "#fdf2f8" }), [
        S("blob", { name: "Pink", x: 280, y: 220, w: 640, h: 560, seed: 3, fill: solid("#f9a8d4"), blur: 70, anim: anim("drift", 0.25, 2) }),
        S("blob", { name: "Blue", x: 900, y: 260, w: 640, h: 600, seed: 7, fill: solid("#93c5fd"), blur: 70, anim: anim("drift", 0.2, 2, 1, true) }),
        S("blob", { name: "Peach", x: 620, y: 620, w: 700, h: 500, seed: 11, fill: solid("#fdba74"), blur: 70, anim: anim("breathe", 0.3, 0.6) }),
        S("blob", { name: "Mint", x: 120, y: 640, w: 460, h: 420, seed: 5, fill: solid("#86efac"), blur: 60, anim: anim("drift", 0.3, 1.5, 2) }),
      ]),
  },
  {
    id: "neon-grid",
    name: "Neon grid",
    group: "Backgrounds",
    build: () =>
      scene(bg({ a: "#07060d", pattern: "grid", patternColor: "#c026d3", patternOpacity: 0.18, patternSize: 50, vignette: 0.6 }), [
        S("polygon", { name: "Hexagon", w: 300, h: 300, points: 6, fill: { ...solid("#000"), type: "none" }, stroke: "#f0abfc", strokeWidth: 6, glow: 18, glowColor: "#d946ef", anim: anim("spin", 0.2) }),
        S("ring", { name: "Ring", w: 440, h: 440, inner: 0.96, fill: solid("#22d3ee"), glow: 14, glowColor: "#22d3ee", anim: anim("pulse", 0.6, 0.6) }),
        S("ellipse", { name: "Core", w: 60, h: 60, fill: solid("#ffffff"), glow: 30, glowColor: "#f0abfc", anim: anim("heartbeat", 0.8) }),
      ]),
  },
  {
    id: "pastel-blobs",
    name: "Pastel blobs",
    group: "Backgrounds",
    build: () =>
      scene(bg({ a: "#fffaf0" }), [
        S("blob", { name: "Lilac", x: 300, y: 300, w: 340, h: 320, seed: 2, fill: solid("#d0bfff"), anim: anim("jelly", 0.5, 0.8) }),
        S("blob", { name: "Lemon", x: 760, y: 220, w: 260, h: 240, seed: 9, fill: solid("#ffec99"), anim: anim("jelly", 0.6, 0.8, 0.6) }),
        S("blob", { name: "Mint", x: 880, y: 520, w: 380, h: 340, seed: 4, fill: solid("#b2f2bb"), anim: anim("jelly", 0.45, 0.8, 1.2) }),
        S("blob", { name: "Rose", x: 480, y: 560, w: 240, h: 220, seed: 13, fill: solid("#ffc9c9"), anim: anim("jelly", 0.7, 0.8, 0.3) }),
      ]),
  },
  {
    id: "memphis",
    name: "Memphis",
    group: "Backgrounds",
    build: () =>
      scene(bg({ a: "#fff3bf", pattern: "dots", patternColor: "#1a1a1a", patternOpacity: 0.12, patternSize: 26 }), [
        S("squiggle", { name: "Squiggle", x: 260, y: 180, w: 300, h: 70, points: 3, fill: solid("#e64980"), strokeWidth: 14, anim: anim("drift", 0.5) }),
        S("zigzag", { name: "Zigzag", x: 900, y: 600, w: 320, h: 70, points: 7, fill: solid("#1c7ed6"), strokeWidth: 12, anim: anim("shake", 0.3, 0.6) }),
        S("triangle", { name: "Triangle", x: 900, y: 220, w: 200, h: 180, rotation: 15, fill: solid("#37b24d"), stroke: "#1a1a1a", strokeWidth: 6, anim: anim("spin", 0.15) }),
        S("ellipse", { name: "Circle", x: 360, y: 560, w: 200, h: 200, fill: solid("#ff922b"), stroke: "#1a1a1a", strokeWidth: 6, anim: anim("bounce", 0.6, 0.6) }),
        S("cross", { name: "Plus", x: 620, y: 380, w: 120, h: 120, inner: 0.3, fill: solid("#1a1a1a"), anim: anim("spin", 0.3, 1, 0, true) }),
        S("rect", { name: "Stripe", x: 620, y: 120, w: 180, h: 50, rotation: -12, fill: solid("#7048e8") }),
      ]),
  },
  {
    id: "starfield",
    name: "Starfield",
    group: "Backgrounds",
    build: () => {
      const r = rng(42);
      return scene(
        bg({ type: "radial", a: "#141b3a", b: "#03040a" }),
        Array.from({ length: 34 }, (_, i) => {
          const size = 10 + r() * 34;
          return S("star", {
            name: `Star ${i + 1}`,
            x: r() * 1200,
            y: r() * 750,
            w: size,
            h: size,
            points: 4,
            inner: 0.25,
            fill: solid(r() > 0.7 ? "#ffe8a3" : "#ffffff"),
            glow: size / 3,
            glowColor: "#a5b4fc",
            anim: anim("blink", 0.4 + r(), 1.4, r() * 4),
          });
        })
      );
    },
  },
  {
    id: "holo",
    name: "Holographic",
    group: "Backgrounds",
    build: () =>
      scene(bg({ type: "linear", a: "#e0e7ff", b: "#fce7f3", angle: 45 }), [
        S("blob", { name: "Sheen", x: 600, y: 375, w: 900, h: 600, seed: 21, fill: linear("#a5f3fc", "#f0abfc", 30), blur: 50, opacity: 0.9, anim: anim("shimmer", 0.25) }),
        S("ring", { name: "Ring", w: 360, h: 360, inner: 0.7, fill: linear("#c4b5fd", "#67e8f9", 45), opacity: 0.85, anim: anim("spin", 0.2) }),
        S("squircle", { name: "Tile", w: 180, h: 180, inner: 0.6, fill: linear("#ffffff", "#e9d5ff", 135), shadow: 14, anim: anim("float", 0.6) }),
      ]),
  },
  {
    id: "stripes",
    name: "Candy stripes",
    group: "Backgrounds",
    build: () =>
      scene(bg({ a: "#ffe3ec", pattern: "diagonal", patternColor: "#ff8fab", patternOpacity: 0.35, patternSize: 44 }), [
        S("rect", { name: "Pill 1", x: 380, y: 280, w: 320, h: 110, roundness: 1, fill: linear("#ff8fab", "#fb6f92", 0), shadow: 10, anim: anim("float", 0.7) }),
        S("rect", { name: "Pill 2", x: 800, y: 470, w: 320, h: 110, roundness: 1, fill: linear("#a2d2ff", "#7fb5ff", 0), shadow: 10, anim: anim("float", 0.7, 1, 0.8) }),
        S("ellipse", { name: "Gum", x: 860, y: 230, w: 140, h: 140, fill: radial("#fff3b0", "#ffd166"), shadow: 10, anim: anim("bounce", 0.6, 0.7) }),
        S("heart", { name: "Heart", x: 360, y: 540, w: 150, h: 140, fill: solid("#ff4d6d"), anim: anim("heartbeat", 0.9) }),
      ]),
  },
  {
    id: "checker",
    name: "Checkerboard",
    group: "Backgrounds",
    build: () =>
      scene(bg({ a: "#1b1b1f", pattern: "checker", patternColor: "#ffffff", patternOpacity: 0.05, patternSize: 60 }), [
        S("squircle", { name: "Tile", w: 300, h: 300, inner: 0.4, fill: linear("#ff6b6b", "#845ef7", 120), glow: 30, glowColor: "#845ef7", anim: anim("flip", 0.25) }),
      ]),
  },

  /* -------------------------------------------------------------- Scenes */
  {
    id: "retro-sun",
    name: "Retro sun",
    group: "Scenes",
    build: () =>
      scene(bg({ type: "linear", a: "#1a0b2e", b: "#5b1a5e", angle: 90 }), [
        S("ellipse", { name: "Sun", x: 600, y: 330, w: 380, h: 380, fill: linear("#ffd166", "#ef476f", 90), glow: 40, glowColor: "#ff7b54", anim: anim("pulse", 0.3, 0.3) }),
        ...[0, 1, 2, 3].map((i) => S("rect", { name: `Slit ${i + 1}`, x: 600, y: 380 + i * 36, w: 420, h: 8 + i * 4, fill: solid("#3a1450") })),
        S("triangle", { name: "Mountain L", x: 300, y: 600, w: 640, h: 300, fill: linear("#2d0b4e", "#120526", 90) }),
        S("triangle", { name: "Mountain R", x: 900, y: 620, w: 700, h: 260, fill: linear("#3c0f5e", "#120526", 90) }),
        S("rect", { name: "Ground", x: 600, y: 715, w: 1200, h: 70, fill: solid("#0c0318") }),
      ]),
  },
  {
    id: "night-sky",
    name: "Night sky",
    group: "Scenes",
    build: () => {
      const r = rng(7);
      return scene(bg({ type: "linear", a: "#0b1026", b: "#2b2d5c", angle: 90 }), [
        ...Array.from({ length: 18 }, (_, i) =>
          S("star", { name: `Star ${i + 1}`, x: r() * 1200, y: r() * 420, w: 14 + r() * 14, h: 14 + r() * 14, points: 5, inner: 0.45, fill: solid("#fff7d6"), anim: anim("blink", 0.5 + r(), 1.2, r() * 3) })
        ),
        S("crescent", { name: "Moon", x: 900, y: 200, w: 180, h: 180, rotation: -20, inner: 0.55, fill: solid("#fff3c4"), glow: 26, glowColor: "#fde68a", anim: anim("float", 0.3, 0.5) }),
        S("cloud", { name: "Cloud 1", x: 300, y: 430, w: 320, h: 170, fill: solid("#3e4378"), opacity: 0.9, anim: anim("drift", 0.15, 2) }),
        S("cloud", { name: "Cloud 2", x: 760, y: 520, w: 380, h: 200, fill: solid("#4a508c"), opacity: 0.85, anim: anim("drift", 0.12, 2.2, 2, true) }),
        S("wave", { name: "Hills", x: 600, y: 690, w: 1300, h: 160, points: 2, inner: 0.35, fill: solid("#141833") }),
      ]);
    },
  },
  {
    id: "ocean",
    name: "Ocean",
    group: "Scenes",
    build: () => {
      const r = rng(19);
      return scene(bg({ type: "linear", a: "#7dd3fc", b: "#0c4a6e", angle: 90 }), [
        S("ellipse", { name: "Sun", x: 900, y: 160, w: 140, h: 140, fill: solid("#fef08a"), glow: 30, glowColor: "#fde047" }),
        S("wave", { name: "Wave back", x: 600, y: 520, w: 1400, h: 300, points: 3, inner: 0.2, fill: solid("#0ea5e9"), opacity: 0.7, anim: anim("drift", 0.3, 1.5) }),
        S("wave", { name: "Wave mid", x: 600, y: 590, w: 1400, h: 260, points: 4, inner: 0.22, fill: solid("#0284c7"), anim: anim("drift", 0.35, 1.5, 1, true) }),
        S("wave", { name: "Wave front", x: 600, y: 660, w: 1400, h: 200, points: 5, inner: 0.25, fill: solid("#075985"), anim: anim("drift", 0.4, 1.2, 0.5) }),
        ...Array.from({ length: 8 }, (_, i) =>
          S("ring", { name: `Bubble ${i + 1}`, x: 100 + r() * 1000, y: 620 + r() * 100, w: 20 + r() * 26, h: 20 + r() * 26, inner: 0.8, fill: solid("#e0f2fe"), anim: anim("rise", 0.3 + r() * 0.4, 1.5, r() * 6) })
        ),
      ]);
    },
  },
  {
    id: "weather",
    name: "Weather",
    group: "Scenes",
    build: () =>
      scene(bg({ type: "linear", a: "#94a3b8", b: "#334155", angle: 90 }), [
        S("star", { name: "Sun rays", x: 420, y: 240, w: 260, h: 260, points: 14, inner: 0.7, fill: solid("#facc15"), anim: anim("spin", 0.2) }),
        S("ellipse", { name: "Sun", x: 420, y: 240, w: 170, h: 170, fill: radial("#fef08a", "#f59e0b") }),
        S("cloud", { name: "Cloud", x: 620, y: 330, w: 460, h: 260, fill: linear("#f8fafc", "#cbd5e1", 90), shadow: 16, anim: anim("drift", 0.25, 1.2) }),
        S("lightning", { name: "Bolt", x: 700, y: 520, w: 110, h: 200, fill: solid("#fde047"), glow: 20, glowColor: "#facc15", anim: anim("blink", 1.2, 2) }),
        ...[0, 1, 2].map((i) => S("drop", { name: `Drop ${i + 1}`, x: 500 + i * 70, y: 520, w: 34, h: 50, fill: solid("#7dd3fc"), anim: anim("rise", 0.8, -1.4, i * 0.4) })),
      ]),
  },
  {
    id: "solar",
    name: "Solar system",
    group: "Scenes",
    build: () =>
      scene(bg({ type: "radial", a: "#111827", b: "#030712", pattern: "dots", patternOpacity: 0.06, patternSize: 34 }), [
        S("ring", { name: "Orbit 1", w: 300, h: 300, inner: 0.99, fill: solid("#334155") }),
        S("ring", { name: "Orbit 2", w: 500, h: 500, inner: 0.994, fill: solid("#334155") }),
        S("ellipse", { name: "Sun", w: 130, h: 130, fill: radial("#fff7ae", "#f97316"), glow: 40, glowColor: "#fb923c", anim: anim("pulse", 0.4, 0.4) }),
        S("ellipse", { name: "Planet 1", w: 36, h: 36, fill: solid("#60a5fa"), anim: anim("orbit", 0.5, 3.75) }),
        S("ellipse", { name: "Planet 2", w: 56, h: 56, fill: linear("#f472b6", "#a855f7", 45), anim: anim("orbit", 0.25, 6.25, 0, true) }),
      ]),
  },
  {
    id: "flower-field",
    name: "Flower field",
    group: "Scenes",
    build: () => {
      const colors = ["#ff8787", "#ffd43b", "#f783ac", "#ffa94d", "#b197fc"];
      return scene(bg({ type: "linear", a: "#d3f9d8", b: "#8ce99a", angle: 90 }), [
        ...colors.map((c, i) =>
          S("flower", { name: `Flower ${i + 1}`, x: 160 + i * 220, y: 300 + (i % 2) * 180, w: 170, h: 170, points: 5 + i, fill: solid(c), anim: anim("spin", 0.15 + i * 0.03, 1, 0, i % 2 === 1) })
        ),
        ...colors.map((_, i) => S("ellipse", { name: `Centre ${i + 1}`, x: 160 + i * 220, y: 300 + (i % 2) * 180, w: 50, h: 50, fill: solid("#fff9db") })),
        ...[0, 1, 2].map((i) => S("leaf", { name: `Leaf ${i + 1}`, x: 280 + i * 330, y: 640, w: 80, h: 140, rotation: -20 + i * 20, fill: solid("#2f9e44"), anim: anim("swing", 0.4, 0.6, i * 0.5) })),
      ]);
    },
  },
  {
    id: "clockwork",
    name: "Clockwork",
    group: "Scenes",
    build: () =>
      scene(bg({ type: "radial", a: "#3b2f20", b: "#130f0a" }), [
        S("gear", { name: "Big gear", x: 500, y: 380, w: 360, h: 360, points: 16, inner: 0.14, roundness: 0.1, fill: linear("#f0c27b", "#a0692e", 135), shadow: 16, anim: anim("spin", 0.15) }),
        S("gear", { name: "Small gear", x: 760, y: 260, w: 220, h: 220, points: 10, inner: 0.18, roundness: 0.1, fill: linear("#d9a35c", "#7a4b1f", 135), shadow: 16, anim: anim("spin", 0.24, 1, 0, true) }),
        S("gear", { name: "Tiny gear", x: 790, y: 520, w: 150, h: 150, points: 8, inner: 0.2, roundness: 0.1, fill: linear("#c4914b", "#6b3f17", 135), shadow: 16, anim: anim("spin", 0.36) }),
        S("ellipse", { name: "Hub", x: 500, y: 380, w: 80, h: 80, fill: solid("#2a2117") }),
      ]),
  },
  {
    id: "chat",
    name: "Chat bubbles",
    group: "Scenes",
    build: () =>
      scene(bg({ a: "#f4f4f8" }), [
        S("bubble", { name: "Hi", x: 440, y: 240, w: 320, h: 170, roundness: 0.35, inner: 0.3, fill: solid("#e9ecef"), anim: anim("float", 0.5, 0.5) }),
        S("bubble", { name: "Reply", x: 780, y: 420, w: 360, h: 180, roundness: 0.35, inner: 0.3, rotation: 0, fill: linear("#4f7cff", "#7c5cff", 135), shadow: 10, anim: anim("float", 0.5, 0.5, 0.8) }),
        S("ellipse", { name: "Typing 1", x: 380, y: 560, w: 28, h: 28, fill: solid("#adb5bd"), anim: anim("bounce", 1, 0.3) }),
        S("ellipse", { name: "Typing 2", x: 430, y: 560, w: 28, h: 28, fill: solid("#adb5bd"), anim: anim("bounce", 1, 0.3, 0.15) }),
        S("ellipse", { name: "Typing 3", x: 480, y: 560, w: 28, h: 28, fill: solid("#adb5bd"), anim: anim("bounce", 1, 0.3, 0.3) }),
      ]),
  },
  {
    id: "lava",
    name: "Lava lamp",
    group: "Scenes",
    build: () =>
      scene(bg({ type: "linear", a: "#3b0a0a", b: "#7c1d12", angle: 90 }), [
        S("blob", { name: "Blob 1", x: 480, y: 520, w: 260, h: 300, seed: 6, fill: radial("#ffb347", "#ff3c00"), blur: 8, anim: anim("float", 0.2, 5) }),
        S("blob", { name: "Blob 2", x: 720, y: 300, w: 200, h: 240, seed: 14, fill: radial("#ffd27f", "#ff5f1f"), blur: 8, anim: anim("float", 0.25, 4, 2, true) }),
        S("blob", { name: "Blob 3", x: 600, y: 640, w: 520, h: 200, seed: 8, fill: radial("#ff8a3d", "#c21807"), blur: 10, anim: anim("jelly", 0.3, 0.6) }),
      ]),
  },
  {
    id: "crystal",
    name: "Crystals",
    group: "Scenes",
    build: () =>
      scene(bg({ type: "radial", a: "#1e1b4b", b: "#09090f" }), [
        S("polygon", { name: "Gem 1", x: 480, y: 380, w: 200, h: 320, points: 4, fill: linear("#a5f3fc", "#6366f1", 120), opacity: 0.9, glow: 20, glowColor: "#818cf8", anim: anim("float", 0.4) }),
        S("polygon", { name: "Gem 2", x: 680, y: 420, w: 150, h: 240, points: 4, fill: linear("#f5d0fe", "#a21caf", 120), opacity: 0.9, glow: 16, glowColor: "#e879f9", anim: anim("float", 0.4, 1, 0.8) }),
        S("polygon", { name: "Gem 3", x: 820, y: 330, w: 110, h: 170, points: 4, fill: linear("#bbf7d0", "#0d9488", 120), opacity: 0.9, glow: 12, glowColor: "#2dd4bf", anim: anim("float", 0.4, 1, 1.6) }),
        S("star", { name: "Glint", x: 560, y: 250, w: 50, h: 50, points: 4, inner: 0.2, fill: solid("#ffffff"), glow: 10, glowColor: "#ffffff", anim: anim("shimmer", 0.5) }),
      ]),
  },

  /* -------------------------------------------------------------- Motion */
  {
    id: "loader",
    name: "Loader",
    group: "Motion",
    build: () =>
      scene(bg({ a: "#0e0e14" }), [
        S("arc", { name: "Outer", w: 260, h: 260, points: 270, inner: 0.08, fill: solid("#4f7cff"), anim: anim("spin", 0.8) }),
        S("arc", { name: "Middle", w: 190, h: 190, points: 200, inner: 0.1, fill: solid("#a78bfa"), anim: anim("spin", 1.2, 1, 0, true) }),
        S("arc", { name: "Inner", w: 120, h: 120, points: 120, inner: 0.14, fill: solid("#22d3ee"), anim: anim("spin", 1.8) }),
      ]),
  },
  {
    id: "dots-loader",
    name: "Bouncing dots",
    group: "Motion",
    build: () =>
      scene(
        bg({ a: "#faf7ff" }),
        ["#7048e8", "#ae3ec9", "#e64980", "#f76707"].map((c, i) =>
          S("ellipse", { name: `Dot ${i + 1}`, x: 450 + i * 100, y: 400, w: 60, h: 60, fill: solid(c), anim: anim("bounce", 1.6, 1, i * 0.12) })
        )
      ),
  },
  {
    id: "confetti",
    name: "Confetti",
    group: "Motion",
    build: () => {
      const r = rng(99);
      const kinds: ShapeKind[] = ["rect", "triangle", "ellipse", "star", "squiggle"];
      const colors = ["#ff6b6b", "#ffd43b", "#51cf66", "#339af0", "#cc5de8", "#ff922b"];
      return scene(
        bg({ a: "#18161f" }),
        Array.from({ length: 30 }, (_, i) => {
          const kind = kinds[i % kinds.length];
          const size = 24 + r() * 30;
          return S(kind, {
            name: `Bit ${i + 1}`,
            x: r() * 1200,
            y: r() * 750,
            w: kind === "squiggle" ? size * 2 : size,
            h: kind === "rect" ? size / 2 : size,
            rotation: r() * 360,
            points: kind === "squiggle" ? 2 : 5,
            strokeWidth: kind === "squiggle" ? 5 : 0,
            fill: solid(colors[i % colors.length]),
            anim: anim(i % 2 ? "spin" : "wobble", 0.4 + r() * 0.8, 1.5, r() * 3, i % 3 === 0),
          });
        })
      );
    },
  },
  {
    id: "hearts",
    name: "Hearts",
    group: "Motion",
    build: () => {
      const r = rng(5);
      return scene(bg({ type: "radial", a: "#ffdeeb", b: "#fcc2d7" }), [
        S("heart", { name: "Big heart", w: 300, h: 270, fill: linear("#ff4d6d", "#c9184a", 135), shadow: 18, anim: anim("heartbeat", 0.8, 1.2) }),
        ...Array.from({ length: 10 }, (_, i) =>
          S("heart", { name: `Heart ${i + 1}`, x: 80 + r() * 1040, y: 650 + r() * 80, w: 30 + r() * 30, h: 28 + r() * 26, fill: solid(r() > 0.5 ? "#ff8fab" : "#ffb3c6"), anim: anim("rise", 0.25 + r() * 0.3, 3, r() * 8) })
        ),
      ]);
    },
  },
  {
    id: "pulse-rings",
    name: "Pulse rings",
    group: "Motion",
    build: () =>
      scene(bg({ a: "#06121c", vignette: 0.5 }), [
        ...[0, 1, 2, 3].map((i) =>
          S("ring", { name: `Ring ${i + 1}`, w: 160 + i * 120, h: 160 + i * 120, inner: 0.96, fill: solid("#2dd4bf"), opacity: 1 - i * 0.2, anim: anim("pulse", 0.6, 1, i * 0.25) })
        ),
        S("ellipse", { name: "Core", w: 90, h: 90, fill: radial("#ccfbf1", "#14b8a6"), glow: 30, glowColor: "#2dd4bf", anim: anim("heartbeat", 0.7) }),
      ]),
  },
  {
    id: "arrows",
    name: "Arrow flow",
    group: "Motion",
    build: () =>
      scene(
        bg({ a: "#111827", pattern: "lines", patternOpacity: 0.05, patternSize: 30 }),
        [0, 1, 2, 3, 4].map((i) =>
          S("chevron", { name: `Chevron ${i + 1}`, x: 360 + i * 120, y: 375, w: 100, h: 160, inner: 0.35, fill: solid("#fbbf24"), anim: anim("breathe", 1, 1.8, i * 0.15) })
        )
      ),
  },
  {
    id: "jelly-buttons",
    name: "Jelly buttons",
    group: "Motion",
    build: () =>
      scene(bg({ a: "#f1f3f5" }), [
        S("rect", { name: "Button", x: 600, y: 300, w: 320, h: 110, roundness: 1, fill: linear("#5c7cfa", "#4263eb", 90), shadow: 14, anim: anim("jelly", 0.5) }),
        S("rect", { name: "Toggle", x: 600, y: 470, w: 160, h: 80, roundness: 1, fill: solid("#ced4da") }),
        S("ellipse", { name: "Knob", x: 575, y: 470, w: 64, h: 64, fill: solid("#ffffff"), shadow: 8, anim: anim("drift", 0.4, 0.6) }),
      ]),
  },
];

export const TEMPLATE_GROUPS = ["Basics", "Backgrounds", "Scenes", "Motion"] as const;
