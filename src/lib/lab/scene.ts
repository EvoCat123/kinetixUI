/**
 * The Lab's data: a scene is a background and a stack of shapes, each with its own paint, stroke, effects and a
 * looping animation. Everything here is plain data so it can be saved, undone and turned into an SVG.
 */

export const STAGE_W = 1200;
export const STAGE_H = 750;

export type ShapeKind =
  | "rect"
  | "ellipse"
  | "polygon"
  | "star"
  | "triangle"
  | "rightTriangle"
  | "parallelogram"
  | "trapezoid"
  | "cross"
  | "arrow"
  | "chevron"
  | "heart"
  | "ring"
  | "arc"
  | "pie"
  | "crescent"
  | "squircle"
  | "blob"
  | "cloud"
  | "drop"
  | "leaf"
  | "lightning"
  | "bubble"
  | "flower"
  | "gear"
  | "wave"
  | "infinity"
  | "shield"
  | "line"
  | "zigzag"
  | "squiggle"
  | "spiral";

export type PaintType = "solid" | "linear" | "radial" | "none";

export interface Paint {
  type: PaintType;
  a: string;
  b: string;
  /** Linear gradients: 0 runs left to right, 90 top to bottom. */
  angle: number;
}

export type AnimKind =
  | "none"
  | "float"
  | "spin"
  | "pulse"
  | "bounce"
  | "wobble"
  | "swing"
  | "orbit"
  | "breathe"
  | "shimmer"
  | "jelly"
  | "drift"
  | "blink"
  | "heartbeat"
  | "shake"
  | "flip"
  | "rise";

export interface ShapeAnim {
  kind: AnimKind;
  /** Loops per 4 seconds. */
  speed: number;
  /** How far it moves, 0–2. */
  amount: number;
  /** Seconds before it starts. */
  delay: number;
  reverse: boolean;
}

export type BlendMode =
  | "normal"
  | "screen"
  | "multiply"
  | "overlay"
  | "lighten"
  | "darken"
  | "color-dodge"
  | "soft-light"
  | "difference"
  | "exclusion";

export type DashStyle = "solid" | "dashed" | "dotted";

export interface LabShape {
  id: string;
  name: string;
  kind: ShapeKind;
  /** Centre, in stage units (the stage is STAGE_W × STAGE_H). */
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  /** Sides, points, petals, teeth, turns… what it counts depends on the kind. */
  points: number;
  /** Inner size, thickness, slant… what it changes depends on the kind. 0–1. */
  inner: number;
  /** How round the corners are, 0–1. */
  roundness: number;
  /** Blobs: which random shape. */
  seed: number;
  fill: Paint;
  opacity: number;
  stroke: string;
  strokeWidth: number;
  dash: DashStyle;
  blur: number;
  glow: number;
  glowColor: string;
  shadow: number;
  blend: BlendMode;
  anim: ShapeAnim;
  hidden: boolean;
}

export type BgPattern = "none" | "grid" | "dots" | "lines" | "diagonal" | "checker";

export interface LabBackground {
  type: "solid" | "linear" | "radial";
  a: string;
  b: string;
  angle: number;
  pattern: BgPattern;
  patternColor: string;
  patternOpacity: number;
  patternSize: number;
  /** Darkening at the edges, 0–1. */
  vignette: number;
}

export interface SceneAdjust {
  /** Degrees. */
  hue: number;
  saturation: number;
  brightness: number;
  contrast: number;
}

export interface LabScene {
  bg: LabBackground;
  shapes: LabShape[];
  adjust: SceneAdjust;
}

export const DEFAULT_ADJUST: SceneAdjust = { hue: 0, saturation: 1, brightness: 1, contrast: 1 };

export const DEFAULT_BG: LabBackground = {
  type: "solid",
  a: "#111017",
  b: "#1d1830",
  angle: 90,
  pattern: "none",
  patternColor: "#ffffff",
  patternOpacity: 0.08,
  patternSize: 40,
  vignette: 0,
};

export const NO_ANIM: ShapeAnim = { kind: "none", speed: 1, amount: 1, delay: 0, reverse: false };

let counter = 0;
/** A short id that is new on this page. */
export function newId(): string {
  counter += 1;
  return `s${Date.now().toString(36).slice(-4)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

/** Everything a shape needs, with the given parts changed. */
export function makeShape(kind: ShapeKind, part: Partial<LabShape> = {}): LabShape {
  const spec = KIND_SPECS[kind];
  return {
    id: newId(),
    name: spec.name,
    kind,
    x: STAGE_W / 2,
    y: STAGE_H / 2,
    w: 220,
    h: 220,
    rotation: 0,
    points: spec.points?.default ?? 5,
    inner: spec.inner?.default ?? 0.5,
    roundness: 0,
    seed: 1,
    fill: { type: spec.open ? "solid" : "solid", a: "#4f7cff", b: "#a78bfa", angle: 90 },
    opacity: 1,
    stroke: "#ffffff",
    strokeWidth: spec.open ? 10 : 0,
    dash: "solid",
    blur: 0,
    glow: 0,
    glowColor: "#4f7cff",
    shadow: 0,
    blend: "normal",
    anim: { ...NO_ANIM },
    hidden: false,
    ...part,
  };
}

interface NumSpec {
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface KindSpec {
  name: string;
  /** What "points" means for this kind, if anything. */
  points?: NumSpec;
  /** What "inner" means for this kind, if anything. */
  inner?: NumSpec;
  /** Corners that "roundness" can round. */
  round: boolean;
  /** A line, not an area: drawn with the stroke only, in the fill's colour. */
  open?: boolean;
  /** Blobs: has a shuffle button. */
  seeded?: boolean;
}

const pct = (label: string, def: number, min = 0.05, max = 0.95): NumSpec => ({ label, min, max, step: 0.01, default: def });

export const KIND_SPECS: Record<ShapeKind, KindSpec> = {
  rect: { name: "Rectangle", round: true },
  ellipse: { name: "Ellipse", round: false },
  polygon: { name: "Polygon", points: { label: "Sides", min: 3, max: 16, step: 1, default: 6 }, round: true },
  star: {
    name: "Star",
    points: { label: "Points", min: 3, max: 32, step: 1, default: 5 },
    inner: pct("Inner size", 0.45),
    round: true,
  },
  triangle: { name: "Triangle", round: true },
  rightTriangle: { name: "Right triangle", round: true },
  parallelogram: { name: "Parallelogram", inner: pct("Slant", 0.3, 0, 0.9), round: true },
  trapezoid: { name: "Trapezoid", inner: pct("Top width", 0.55, 0.05, 1), round: true },
  cross: { name: "Cross", inner: pct("Thickness", 0.34), round: true },
  arrow: { name: "Arrow", inner: pct("Shaft", 0.4), round: true },
  chevron: { name: "Chevron", inner: pct("Thickness", 0.4), round: true },
  heart: { name: "Heart", round: false },
  ring: { name: "Ring", inner: pct("Hole", 0.62), round: false },
  arc: {
    name: "Arc",
    points: { label: "Sweep", min: 10, max: 350, step: 5, default: 270 },
    inner: pct("Thickness", 0.22, 0.02, 1),
    round: false,
  },
  pie: { name: "Pie", points: { label: "Sweep", min: 10, max: 359, step: 1, default: 270 }, round: false },
  crescent: { name: "Moon", inner: pct("Thickness", 0.45, 0, 0.95), round: false },
  squircle: { name: "Squircle", inner: pct("Squareness", 0.5, 0, 1), round: false },
  blob: {
    name: "Blob",
    points: { label: "Lobes", min: 3, max: 12, step: 1, default: 6 },
    inner: pct("Wobble", 0.35, 0, 0.9),
    round: false,
    seeded: true,
  },
  cloud: { name: "Cloud", round: false },
  drop: { name: "Drop", round: false },
  leaf: { name: "Leaf", round: false },
  lightning: { name: "Bolt", round: true },
  bubble: { name: "Speech bubble", inner: pct("Tail", 0.3, 0.1, 0.8), round: true },
  flower: {
    name: "Flower",
    points: { label: "Petals", min: 3, max: 16, step: 1, default: 6 },
    inner: pct("Petal depth", 0.45, 0.05, 0.9),
    round: false,
  },
  gear: {
    name: "Gear",
    points: { label: "Teeth", min: 4, max: 32, step: 1, default: 10 },
    inner: pct("Tooth depth", 0.2, 0.05, 0.5),
    round: true,
  },
  wave: {
    name: "Wave",
    points: { label: "Waves", min: 1, max: 10, step: 1, default: 3 },
    inner: pct("Height", 0.3, 0, 0.9),
    round: false,
  },
  infinity: { name: "Infinity", round: false },
  shield: { name: "Shield", round: false },
  line: { name: "Line", round: false, open: true },
  zigzag: { name: "Zigzag", points: { label: "Zigs", min: 2, max: 24, step: 1, default: 6 }, round: false, open: true },
  squiggle: {
    name: "Squiggle",
    points: { label: "Waves", min: 1, max: 12, step: 1, default: 3 },
    round: false,
    open: true,
  },
  spiral: {
    name: "Spiral",
    points: { label: "Turns", min: 1, max: 10, step: 1, default: 3 },
    round: false,
    open: true,
  },
};

/** The shapes to pick from: one kind can show up more than once with different starting settings. */
export interface LibraryItem {
  id: string;
  name: string;
  kind: ShapeKind;
  part?: Partial<LabShape>;
}

export const SHAPE_LIBRARY: LibraryItem[] = [
  { id: "square", name: "Square", kind: "rect" },
  { id: "rounded", name: "Rounded", kind: "rect", part: { roundness: 0.35 } },
  { id: "pill", name: "Pill", kind: "rect", part: { w: 300, h: 120, roundness: 1 } },
  { id: "circle", name: "Circle", kind: "ellipse" },
  { id: "ellipse", name: "Ellipse", kind: "ellipse", part: { w: 300, h: 180 } },
  { id: "triangle", name: "Triangle", kind: "triangle" },
  { id: "right-triangle", name: "Right triangle", kind: "rightTriangle" },
  { id: "diamond", name: "Diamond", kind: "polygon", part: { points: 4, h: 260 } },
  { id: "pentagon", name: "Pentagon", kind: "polygon", part: { points: 5 } },
  { id: "hexagon", name: "Hexagon", kind: "polygon", part: { points: 6 } },
  { id: "octagon", name: "Octagon", kind: "polygon", part: { points: 8 } },
  { id: "star", name: "Star", kind: "star" },
  { id: "sparkle", name: "Sparkle", kind: "star", part: { points: 4, inner: 0.22 } },
  { id: "burst", name: "Burst", kind: "star", part: { points: 18, inner: 0.78 } },
  { id: "parallelogram", name: "Parallelogram", kind: "parallelogram", part: { w: 280, h: 160 } },
  { id: "trapezoid", name: "Trapezoid", kind: "trapezoid", part: { w: 260, h: 170 } },
  { id: "cross", name: "Cross", kind: "cross" },
  { id: "arrow", name: "Arrow", kind: "arrow", part: { w: 280, h: 170 } },
  { id: "chevron", name: "Chevron", kind: "chevron", part: { w: 160, h: 220 } },
  { id: "heart", name: "Heart", kind: "heart" },
  { id: "ring", name: "Ring", kind: "ring" },
  { id: "arc", name: "Arc", kind: "arc" },
  { id: "pie", name: "Pie", kind: "pie" },
  { id: "semicircle", name: "Half circle", kind: "pie", part: { points: 180, rotation: -90 } },
  { id: "moon", name: "Moon", kind: "crescent" },
  { id: "squircle", name: "Squircle", kind: "squircle" },
  { id: "blob", name: "Blob", kind: "blob" },
  { id: "cloud", name: "Cloud", kind: "cloud", part: { w: 300, h: 180 } },
  { id: "drop", name: "Drop", kind: "drop", part: { w: 170, h: 240 } },
  { id: "leaf", name: "Leaf", kind: "leaf", part: { w: 160, h: 260 } },
  { id: "bolt", name: "Bolt", kind: "lightning", part: { w: 150, h: 260 } },
  { id: "bubble", name: "Speech", kind: "bubble", part: { w: 280, h: 200, roundness: 0.3 } },
  { id: "flower", name: "Flower", kind: "flower" },
  { id: "gear", name: "Gear", kind: "gear", part: { roundness: 0.1 } },
  { id: "wave", name: "Wave", kind: "wave", part: { w: 420, h: 160 } },
  { id: "infinity", name: "Infinity", kind: "infinity", part: { w: 320, h: 150 } },
  { id: "shield", name: "Shield", kind: "shield", part: { w: 200, h: 240 } },
  { id: "line", name: "Line", kind: "line", part: { w: 320, h: 20 } },
  { id: "zigzag", name: "Zigzag", kind: "zigzag", part: { w: 320, h: 80 } },
  { id: "squiggle", name: "Squiggle", kind: "squiggle", part: { w: 320, h: 80 } },
  { id: "spiral", name: "Spiral", kind: "spiral", part: { strokeWidth: 8 } },
];

/* ------------------------------------------------------------------ paths */

type Pt = [number, number];

const r2 = (n: number) => Math.round(n * 100) / 100;
const pt = (p: Pt) => `${r2(p[0])} ${r2(p[1])}`;

/** A closed outline through the points, each corner cut back by up to `radius` and bent round. */
export function roundedPolygon(pts: Pt[], radius: number): string {
  if (pts.length < 3) return "";
  if (radius <= 0) return `M${pts.map(pt).join("L")}Z`;
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const next = pts[(i + 1) % n];
    const v1: Pt = [prev[0] - cur[0], prev[1] - cur[1]];
    const v2: Pt = [next[0] - cur[0], next[1] - cur[1]];
    const l1 = Math.hypot(v1[0], v1[1]) || 1;
    const l2 = Math.hypot(v2[0], v2[1]) || 1;
    const rr = Math.min(radius, l1 / 2, l2 / 2);
    const a: Pt = [cur[0] + (v1[0] / l1) * rr, cur[1] + (v1[1] / l1) * rr];
    const b: Pt = [cur[0] + (v2[0] / l2) * rr, cur[1] + (v2[1] / l2) * rr];
    d += `${i === 0 ? "M" : "L"}${pt(a)}Q${pt(cur)} ${pt(b)}`;
  }
  return `${d}Z`;
}

/** A smooth closed curve through the points (Catmull-Rom). */
function smoothClosed(pts: Pt[]): string {
  const n = pts.length;
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return `${d}Z`;
}

const polyline = (pts: Pt[]) => `M${pts.map(pt).join("L")}`;

/** Points round an ellipse of half-sizes rx, ry, starting at the top. */
function around(count: number, rx: number, ry: number, radiusAt: (i: number) => number = () => 1, offset = 0): Pt[] {
  return Array.from({ length: count }, (_, i) => {
    const t = -Math.PI / 2 + offset + (i / count) * Math.PI * 2;
    const k = radiusAt(i);
    return [Math.cos(t) * rx * k, Math.sin(t) * ry * k];
  });
}

/** Repeatable 0–1 noise from a seed. */
function seeded(seed: number) {
  let s = Math.floor(seed * 9973) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** A unit path (drawn in a 100 × 100 box from -50 to 50) scaled to the shape's size. */
function scaleUnit(d: string, w: number, h: number): string {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, (num) => {
    const v = Number(num);
    const out = i % 2 === 0 ? (v / 100) * w : (v / 100) * h;
    i += 1;
    return String(r2(out));
  });
}

const HEART = "M0 -22C-10 -48 -50 -44 -50 -14C-50 12 -20 30 0 48C20 30 50 12 50 -14C50 -44 10 -48 0 -22Z";
const CLOUD =
  "M-34 40C-46 40 -50 28 -50 20C-50 8 -40 0 -30 2C-30 -18 -14 -30 4 -26C14 -42 40 -38 42 -16C50 -14 50 0 50 6C50 24 44 40 30 40Z";
const DROP = "M0 -50C14 -26 36 -6 36 16C36 36 20 50 0 50C-20 50 -36 36 -36 16C-36 -6 -14 -26 0 -50Z";
const LEAF = "M0 -50C30 -30 36 10 0 50C-36 10 -30 -30 0 -50Z";
const SHIELD = "M0 -50L44 -36C44 6 30 34 0 50C-30 34 -44 6 -44 -36Z";

/**
 * The outline of a shape, drawn around (0, 0) in a w × h box, before it is moved and turned into place.
 * Every number is rounded to two places, so the saved SVG stays small.
 */
export function shapePath(s: Pick<LabShape, "kind" | "w" | "h" | "points" | "inner" | "roundness" | "seed">): string {
  const w = Math.max(1, s.w);
  const h = Math.max(1, s.h);
  const hw = w / 2;
  const hh = h / 2;
  const rad = s.roundness * Math.min(w, h) * 0.5;
  const inner = s.inner;
  const n = Math.round(s.points);

  switch (s.kind) {
    case "rect":
      return roundedPolygon(
        [
          [-hw, -hh],
          [hw, -hh],
          [hw, hh],
          [-hw, hh],
        ],
        rad
      );
    case "ellipse":
      return `M${-hw} 0A${hw} ${hh} 0 1 0 ${hw} 0A${hw} ${hh} 0 1 0 ${-hw} 0Z`;
    case "polygon":
      return roundedPolygon(around(Math.max(3, n), hw, hh), rad);
    case "star":
      return roundedPolygon(
        around(Math.max(3, n) * 2, hw, hh, (i) => (i % 2 === 0 ? 1 : inner)),
        rad * 0.5
      );
    case "triangle":
      return roundedPolygon(
        [
          [0, -hh],
          [hw, hh],
          [-hw, hh],
        ],
        rad
      );
    case "rightTriangle":
      return roundedPolygon(
        [
          [-hw, -hh],
          [hw, hh],
          [-hw, hh],
        ],
        rad
      );
    case "parallelogram": {
      const o = inner * w * 0.5;
      return roundedPolygon(
        [
          [-hw + o, -hh],
          [hw, -hh],
          [hw - o, hh],
          [-hw, hh],
        ],
        rad
      );
    }
    case "trapezoid": {
      const t = (inner * w) / 2;
      return roundedPolygon(
        [
          [-t, -hh],
          [t, -hh],
          [hw, hh],
          [-hw, hh],
        ],
        rad
      );
    }
    case "cross": {
      const tx = (inner * w) / 2;
      const ty = (inner * h) / 2;
      return roundedPolygon(
        [
          [-tx, -hh],
          [tx, -hh],
          [tx, -ty],
          [hw, -ty],
          [hw, ty],
          [tx, ty],
          [tx, hh],
          [-tx, hh],
          [-tx, ty],
          [-hw, ty],
          [-hw, -ty],
          [-tx, -ty],
        ],
        rad * 0.5
      );
    }
    case "arrow": {
      const shaft = (inner * h) / 2;
      const neck = hw - Math.min(w * 0.45, h * 0.9);
      return roundedPolygon(
        [
          [-hw, -shaft],
          [neck, -shaft],
          [neck, -hh],
          [hw, 0],
          [neck, hh],
          [neck, shaft],
          [-hw, shaft],
        ],
        rad * 0.4
      );
    }
    case "chevron": {
      const t = inner * w;
      return roundedPolygon(
        [
          [-hw, -hh],
          [-hw + t, -hh],
          [hw, 0],
          [-hw + t, hh],
          [-hw, hh],
          [hw - t, 0],
        ],
        rad * 0.4
      );
    }
    case "heart":
      return scaleUnit(HEART, w, h);
    case "cloud":
      return scaleUnit(CLOUD, w, h);
    case "drop":
      return scaleUnit(DROP, w, h);
    case "leaf":
      return scaleUnit(LEAF, w, h);
    case "shield":
      return scaleUnit(SHIELD, w, h);
    case "ring": {
      const ix = hw * inner;
      const iy = hh * inner;
      return (
        `M${-hw} 0A${hw} ${hh} 0 1 0 ${hw} 0A${hw} ${hh} 0 1 0 ${-hw} 0Z` +
        `M${r2(-ix)} 0A${r2(ix)} ${r2(iy)} 0 1 1 ${r2(ix)} 0A${r2(ix)} ${r2(iy)} 0 1 1 ${r2(-ix)} 0Z`
      );
    }
    case "arc":
    case "pie": {
      const sweep = Math.min(359.9, Math.max(1, s.points));
      const a0 = -Math.PI / 2;
      const a1 = a0 + (sweep * Math.PI) / 180;
      const large = sweep > 180 ? 1 : 0;
      const o0: Pt = [Math.cos(a0) * hw, Math.sin(a0) * hh];
      const o1: Pt = [Math.cos(a1) * hw, Math.sin(a1) * hh];
      if (s.kind === "pie") return `M0 0L${pt(o0)}A${r2(hw)} ${r2(hh)} 0 ${large} 1 ${pt(o1)}Z`;
      const k = 1 - Math.min(1, inner);
      const ix = hw * k;
      const iy = hh * k;
      const i1: Pt = [Math.cos(a1) * ix, Math.sin(a1) * iy];
      const i0: Pt = [Math.cos(a0) * ix, Math.sin(a0) * iy];
      return `M${pt(o0)}A${r2(hw)} ${r2(hh)} 0 ${large} 1 ${pt(o1)}L${pt(i1)}A${r2(ix)} ${r2(iy)} 0 ${large} 0 ${pt(i0)}Z`;
    }
    case "crescent": {
      // The outer edge is half an ellipse w wide; the inner edge a narrower one through the same tips.
      const k = Math.max(0.001, 1 - inner);
      return `M${hw} ${-hh}A${w} ${hh} 0 0 0 ${hw} ${hh}A${r2(w * k)} ${hh} 0 0 1 ${hw} ${-hh}Z`;
    }
    case "squircle": {
      const e = 2 + inner * 8;
      const pts: Pt[] = Array.from({ length: 96 }, (_, i) => {
        const t = (i / 96) * Math.PI * 2;
        const c = Math.cos(t);
        const si = Math.sin(t);
        return [Math.sign(c) * Math.abs(c) ** (2 / e) * hw, Math.sign(si) * Math.abs(si) ** (2 / e) * hh];
      });
      return `M${pts.map(pt).join("L")}Z`;
    }
    case "blob": {
      const rand = seeded(s.seed + n * 31);
      return smoothClosed(around(Math.max(3, n), hw, hh, () => 1 - inner * rand()));
    }
    case "lightning":
      return roundedPolygon(
        (
          [
            [10, -50],
            [-36, 6],
            [-4, 6],
            [-14, 50],
            [36, -10],
            [4, -10],
          ] as Pt[]
        ).map(([x, y]) => [(x / 100) * w, (y / 100) * h]),
        rad * 0.3
      );
    case "bubble": {
      const bodyBottom = hh * 0.55;
      const tx = -hw + w * 0.22;
      const tw = w * 0.16;
      return roundedPolygon(
        [
          [-hw, -hh],
          [hw, -hh],
          [hw, bodyBottom],
          [tx + tw, bodyBottom],
          [tx - w * inner * 0.3, hh],
          [tx, bodyBottom],
          [-hw, bodyBottom],
        ],
        rad
      );
    }
    case "flower": {
      const petals = Math.max(3, n);
      const pts: Pt[] = Array.from({ length: 180 }, (_, i) => {
        const t = -Math.PI / 2 + (i / 180) * Math.PI * 2;
        const k = 1 - inner * (1 - Math.abs(Math.cos((petals * (t + Math.PI / 2)) / 2)) ** 0.6);
        return [Math.cos(t) * hw * k, Math.sin(t) * hh * k];
      });
      return `M${pts.map(pt).join("L")}Z`;
    }
    case "gear": {
      const teeth = Math.max(4, n);
      const pts: Pt[] = [];
      const step = (Math.PI * 2) / teeth;
      const k = 1 - inner;
      for (let i = 0; i < teeth; i++) {
        const t = -Math.PI / 2 + i * step;
        const at = (a: number, r: number): Pt => [Math.cos(a) * hw * r, Math.sin(a) * hh * r];
        pts.push(at(t - step * 0.28, k), at(t - step * 0.16, 1), at(t + step * 0.16, 1), at(t + step * 0.28, k));
      }
      return roundedPolygon(pts, rad * 0.2);
    }
    case "wave": {
      const waves = Math.max(1, n);
      const amp = hh * inner;
      const top: Pt[] = [];
      const bottom: Pt[] = [];
      for (let i = 0; i <= 80; i++) {
        const x = -hw + (i / 80) * w;
        const y = Math.sin((i / 80) * waves * Math.PI * 2) * amp;
        top.push([x, -hh + amp + y]);
        bottom.push([x, hh]);
      }
      return `M${[...top, ...bottom.reverse()].map(pt).join("L")}Z`;
    }
    case "infinity": {
      const pts: Pt[] = Array.from({ length: 120 }, (_, i) => {
        const t = (i / 120) * Math.PI * 2;
        const d = 1 + Math.sin(t) ** 2;
        return [(Math.cos(t) / d) * hw, ((Math.sin(t) * Math.cos(t)) / d) * h];
      });
      return `M${pts.map(pt).join("L")}Z`;
    }
    case "line":
      return `M${-hw} 0L${hw} 0`;
    case "zigzag": {
      const zigs = Math.max(2, n);
      return polyline(
        Array.from({ length: zigs + 1 }, (_, i): Pt => [-hw + (i / zigs) * w, i % 2 === 0 ? hh : -hh])
      );
    }
    case "squiggle": {
      const waves = Math.max(1, n);
      return polyline(
        Array.from({ length: 81 }, (_, i): Pt => [-hw + (i / 80) * w, Math.sin((i / 80) * waves * Math.PI * 2) * hh])
      );
    }
    case "spiral": {
      const turns = Math.max(1, n);
      const steps = turns * 48;
      return polyline(
        Array.from({ length: steps + 1 }, (_, i): Pt => {
          const f = i / steps;
          const t = f * turns * Math.PI * 2;
          return [Math.cos(t) * hw * f, Math.sin(t) * hh * f];
        })
      );
    }
  }
}

/* ------------------------------------------------------------- animation */

export const ANIM_KINDS: { id: AnimKind; name: string }[] = [
  { id: "none", name: "None" },
  { id: "float", name: "Float" },
  { id: "spin", name: "Spin" },
  { id: "pulse", name: "Pulse" },
  { id: "bounce", name: "Bounce" },
  { id: "wobble", name: "Wobble" },
  { id: "swing", name: "Swing" },
  { id: "orbit", name: "Orbit" },
  { id: "breathe", name: "Breathe" },
  { id: "shimmer", name: "Shimmer" },
  { id: "jelly", name: "Jelly" },
  { id: "drift", name: "Drift" },
  { id: "blink", name: "Blink" },
  { id: "heartbeat", name: "Heartbeat" },
  { id: "shake", name: "Shake" },
  { id: "flip", name: "Flip" },
  { id: "rise", name: "Rise" },
];

/** Keyframes for every animation. Sizes come from --a (amount), so one set serves every shape. */
export const LAB_KEYFRAMES = `
.lab-anim{transform-box:fill-box;transform-origin:center;animation-duration:var(--d,4s);animation-delay:var(--dl,0s);animation-iteration-count:infinite;animation-timing-function:ease-in-out;animation-direction:var(--dir,normal)}
.lab-paused .lab-anim{animation-play-state:paused}
.lab-float{animation-name:lab-float}
@keyframes lab-float{0%,100%{transform:translateY(0)}50%{transform:translateY(calc(var(--a) * -28px))}}
.lab-spin{animation-name:lab-spin;animation-timing-function:linear}
@keyframes lab-spin{to{transform:rotate(360deg)}}
.lab-pulse{animation-name:lab-pulse}
@keyframes lab-pulse{0%,100%{transform:scale(1)}50%{transform:scale(calc(1 + var(--a) * .18))}}
.lab-bounce{animation-name:lab-bounce;animation-timing-function:linear}
@keyframes lab-bounce{0%,100%{transform:translateY(0) scale(1.08,.92)}8%{transform:translateY(0) scale(1)}50%{transform:translateY(calc(var(--a) * -60px)) scale(.96,1.04)}92%{transform:translateY(0) scale(1)}}
.lab-wobble{animation-name:lab-wobble}
@keyframes lab-wobble{0%,100%{transform:rotate(0)}25%{transform:rotate(calc(var(--a) * 10deg))}75%{transform:rotate(calc(var(--a) * -10deg))}}
.lab-swing{animation-name:lab-swing;transform-origin:top center}
@keyframes lab-swing{0%,100%{transform:rotate(calc(var(--a) * 18deg))}50%{transform:rotate(calc(var(--a) * -18deg))}}
.lab-orbit{animation-name:lab-orbit;animation-timing-function:linear}
@keyframes lab-orbit{from{transform:rotate(0deg) translateX(calc(var(--a) * 40px)) rotate(0deg)}to{transform:rotate(360deg) translateX(calc(var(--a) * 40px)) rotate(-360deg)}}
.lab-breathe{animation-name:lab-breathe}
@keyframes lab-breathe{0%,100%{opacity:1}50%{opacity:calc(1 - var(--a) * .45)}}
.lab-shimmer{animation-name:lab-shimmer;animation-timing-function:linear}
@keyframes lab-shimmer{from{filter:hue-rotate(0deg)}to{filter:hue-rotate(360deg)}}
.lab-jelly{animation-name:lab-jelly}
@keyframes lab-jelly{0%,100%{transform:scale(1,1)}30%{transform:scale(calc(1 + var(--a) * .2),calc(1 - var(--a) * .2))}50%{transform:scale(calc(1 - var(--a) * .12),calc(1 + var(--a) * .12))}70%{transform:scale(calc(1 + var(--a) * .06),calc(1 - var(--a) * .06))}}
.lab-drift{animation-name:lab-drift}
@keyframes lab-drift{0%,100%{transform:translate(0,0)}25%{transform:translate(calc(var(--a) * 30px),calc(var(--a) * -14px))}50%{transform:translate(calc(var(--a) * 8px),calc(var(--a) * -30px))}75%{transform:translate(calc(var(--a) * -24px),calc(var(--a) * -10px))}}
.lab-blink{animation-name:lab-blink}
@keyframes lab-blink{0%,40%,100%{opacity:1}50%,60%{opacity:calc(1 - var(--a) * .5)}}
.lab-heartbeat{animation-name:lab-heartbeat}
@keyframes lab-heartbeat{0%,40%,100%{transform:scale(1)}10%,30%{transform:scale(calc(1 + var(--a) * .14))}20%{transform:scale(1)}}
.lab-shake{animation-name:lab-shake;animation-timing-function:linear}
@keyframes lab-shake{0%,100%{transform:translateX(0)}10%,50%,90%{transform:translateX(calc(var(--a) * -8px))}30%,70%{transform:translateX(calc(var(--a) * 8px))}}
.lab-flip{animation-name:lab-flip}
@keyframes lab-flip{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-1)}}
.lab-rise{animation-name:lab-rise;animation-timing-function:linear}
@keyframes lab-rise{0%{transform:translateY(calc(var(--a) * 60px));opacity:0}15%,85%{opacity:1}100%{transform:translateY(calc(var(--a) * -120px));opacity:0}}
`;

/* ------------------------------------------------------------------ scene */

/** Every colour the scene uses, most used first, so they can be changed all at once. */
export function sceneColors(scene: LabScene): string[] {
  const count = new Map<string, number>();
  const add = (c: string) => count.set(c.toLowerCase(), (count.get(c.toLowerCase()) ?? 0) + 1);
  add(scene.bg.a);
  if (scene.bg.type !== "solid") add(scene.bg.b);
  if (scene.bg.pattern !== "none") add(scene.bg.patternColor);
  for (const s of scene.shapes) {
    if (s.fill.type !== "none") add(s.fill.a);
    if (s.fill.type === "linear" || s.fill.type === "radial") add(s.fill.b);
    if (s.strokeWidth > 0) add(s.stroke);
    if (s.glow > 0) add(s.glowColor);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}

/** The scene with every colour passed through `fn`, all in one go. */
export function mapColors(scene: LabScene, fn: (hex: string) => string): LabScene {
  return {
    ...scene,
    bg: { ...scene.bg, a: fn(scene.bg.a), b: fn(scene.bg.b), patternColor: fn(scene.bg.patternColor) },
    shapes: scene.shapes.map((s) => ({
      ...s,
      fill: { ...s.fill, a: fn(s.fill.a), b: fn(s.fill.b) },
      stroke: fn(s.stroke),
      glowColor: fn(s.glowColor),
    })),
  };
}

/** The scene with one colour swapped for another everywhere it is used. */
export function replaceColor(scene: LabScene, from: string, to: string): LabScene {
  const f = from.toLowerCase();
  return mapColors(scene, (c) => (c.toLowerCase() === f ? to : c));
}

/** A copy of a scene whose shapes all have new ids, so two copies never clash. */
export function withFreshIds(scene: LabScene): LabScene {
  return { ...scene, shapes: scene.shapes.map((s) => ({ ...s, id: newId() })) };
}

/** Reads a saved scene back, or null if it isn't one. Missing fields take their defaults. */
export function parseScene(raw: unknown): LabScene | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<LabScene>;
  if (!Array.isArray(r.shapes) || !r.bg || typeof r.bg !== "object") return null;
  const shapes = r.shapes
    .filter((s): s is LabShape => !!s && typeof s === "object" && (s as LabShape).kind in KIND_SPECS)
    .map((s) => {
      const base = makeShape(s.kind);
      return { ...base, ...s, fill: { ...base.fill, ...s.fill }, anim: { ...base.anim, ...s.anim } };
    });
  return { bg: { ...DEFAULT_BG, ...r.bg }, shapes, adjust: { ...DEFAULT_ADJUST, ...r.adjust } };
}
