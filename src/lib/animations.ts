import type { KxValues } from "@/lib/shaderRuntime";
import { THEME_MAP, type ThemeId, type WaveTheme } from "@/lib/themes";
import { HYPERSPEED_WARP_FRAG } from "@/shaders/hyperspeedWarp";
import { LIQUID_CHROME_FRAG } from "@/shaders/liquidChrome";
import { NEON_TOPOGRAPHY_FRAG } from "@/shaders/neonTopography";

/** Where a control's value goes: the clock speed, or one of the three `u_p` slots the shader reads. */
export type ParamSlot = "speed" | 0 | 1 | 2;

export interface ShaderParam {
  /** Prop name in the copied component, and key in share links. */
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  slot: ParamSlot;
  /** One line for the copied component's prop docs. */
  doc: string;
}

export interface AnimationDef {
  id: string;
  name: string;
  /** Name of the copied component and its file. */
  componentName: string;
  /** A few words for the picker. */
  tagline: string;
  /** One sentence for the copied file and the AI prompt. */
  description: string;
  /** Shelf it sits on in the gallery, e.g. "Backgrounds". */
  category: string;
  /** Which release it shipped in. The newest batch gets a "New" badge. */
  batch: number;
  defaultTheme: ThemeId;
  /**
   * A name for every colour the animation draws with: the background first, then each colour its shader reads
   * (u_c1, u_c2, …). Presets fill the background and the first three; `extraColors` fills the rest.
   */
  colorLabels: string[];
  /** Colours past a preset's three, worked out from the preset. One per label after the fourth. */
  extraColors?: (theme: WaveTheme) => string[];
  /** Exactly four: speed plus one for each `u_p` slot. */
  params: ShaderParam[];
  /** Full fragment shader, shared prelude included. */
  frag: string;
}

/** Controls every animation has, after its own four. */
export const COMMON_PARAMS = {
  mouse: { key: "mouse", label: "Mouse", min: 0, max: 2, step: 0.05, default: 1, doc: "How strongly the pointer affects it" },
  grain: { key: "grain", label: "Grain", min: 0, max: 1, step: 0.01, default: 0.25, doc: "Film grain" },
} as const;

/** Everything a visitor can change about one animation. */
export interface ShaderConfig {
  /** The preset the colours came from. They may have been changed since. */
  theme: ThemeId;
  bg: string;
  /** One per colour label after the background. */
  colors: string[];
  params: Record<string, number>;
  mouse: number;
  grain: number;
  autopilot: boolean;
  paused: boolean;
}

const speed = (def: number, max = 2): ShaderParam => ({
  key: "speed",
  label: "Speed",
  min: 0,
  max,
  step: 0.05,
  default: def,
  slot: "speed",
  doc: "Motion speed",
});

const BATCH_1: AnimationDef[] = [
  {
    id: "liquid-chrome",
    name: "Liquid Chrome",
    componentName: "LiquidChrome",
    tagline: "Molten mirror metal",
    description:
      "A warped, flowing metal surface with exact surface normals, Fresnel rim light, sharp highlights and ripples that follow the cursor.",
    category: "Backgrounds",
    batch: 1,
    defaultTheme: "obsidian",
    colorLabels: ["Base", "Shadow", "Body", "Shine", "Glint"],
    extraColors: () => ["#ffffff"],
    params: [
      { key: "warp", label: "Warp", min: 0, max: 2, step: 0.05, default: 0.9, slot: 0, doc: "How far the surface folds over itself" },
      speed(0.5),
      { key: "gloss", label: "Gloss", min: 0, max: 1, step: 0.01, default: 0.75, slot: 1, doc: "Sharpness of reflections and highlights" },
      { key: "scale", label: "Scale", min: 0.5, max: 4, step: 0.05, default: 1.6, slot: 2, doc: "Size of the folds (higher is smaller)" },
    ],
    frag: LIQUID_CHROME_FRAG,
  },
  {
    id: "neon-topography",
    name: "Neon Topography",
    componentName: "NeonTopography",
    tagline: "Glowing contour map",
    description:
      "Crisp glowing contour lines over a shaded elevation map, bending into a gravity well under the cursor.",
    category: "Backgrounds",
    batch: 1,
    defaultTheme: "aurora",
    colorLabels: ["Base", "Low", "Lines", "Peaks"],
    params: [
      { key: "levels", label: "Contour Levels", min: 4, max: 40, step: 1, default: 14, slot: 0, doc: "Contour lines per unit of height" },
      { key: "scale", label: "Scale", min: 0.4, max: 4, step: 0.05, default: 1.4, slot: 1, doc: "Size of the terrain (higher is smaller)" },
      speed(0.5),
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Glow around the lines" },
    ],
    frag: NEON_TOPOGRAPHY_FRAG,
  },
  {
    id: "hyperspeed-warp",
    name: "Hyperspeed Warp",
    componentName: "HyperspeedWarp",
    tagline: "Light-speed tunnel",
    description:
      "Light-speed streaks and layered stars rushing out of a glowing core that leans toward the cursor and surges when it moves.",
    category: "Backgrounds",
    batch: 1,
    defaultTheme: "penitentes",
    colorLabels: ["Space", "Trail", "Streak", "Core", "Stars"],
    extraColors: (t) => [t.colors[2]],
    params: [
      speed(1, 3),
      { key: "density", label: "Density", min: 0, max: 1, step: 0.01, default: 0.6, slot: 0, doc: "Share of streaks switched on" },
      { key: "streakWidth", label: "Streak Width", min: 0.3, max: 4, step: 0.05, default: 1.4, slot: 1, doc: "Streak thickness in pixels" },
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Core and streak glow" },
    ],
    frag: HYPERSPEED_WARP_FRAG,
  },
];

/**
 * Every animation on the Animations page, in picker order. To add a batch: write each shader in src/shaders/
 * (start it with `withPrelude`), describe it like the entries above, and append the list here.
 * Gradient Waves is left out: it is the homepage.
 */
export const ANIMATIONS: AnimationDef[] = [...BATCH_1];

export const ANIMATION_MAP: Record<string, AnimationDef> = Object.fromEntries(ANIMATIONS.map((a) => [a.id, a]));

const LATEST_BATCH = Math.max(...ANIMATIONS.map((a) => a.batch));

/** True for animations in the newest batch. */
export function isNew(anim: AnimationDef): boolean {
  return anim.batch === LATEST_BATCH;
}

/** The colours a preset gives this animation: its background, its three colours, then any extras. */
export function presetColors(anim: AnimationDef, theme: ThemeId): { bg: string; colors: string[] } {
  const t = THEME_MAP[theme];
  return { bg: t.bg, colors: [...t.colors, ...(anim.extraColors?.(t) ?? [])] };
}

/** An animation's look before anyone touches it. */
export function defaultConfig(anim: AnimationDef, theme: ThemeId = anim.defaultTheme): ShaderConfig {
  const { bg, colors } = presetColors(anim, theme);
  return {
    theme,
    bg,
    colors,
    params: Object.fromEntries(anim.params.map((p) => [p.key, p.default])),
    mouse: COMMON_PARAMS.mouse.default,
    grain: COMMON_PARAMS.grain.default,
    autopilot: true,
    paused: false,
  };
}

/** What the runtime reads, from a visitor's config. */
export function toShaderValues(anim: AnimationDef, cfg: ShaderConfig): KxValues {
  const params: [number, number, number] = [0, 0, 0];
  let speedValue = 1;
  for (const p of anim.params) {
    const value = cfg.params[p.key] ?? p.default;
    if (p.slot === "speed") speedValue = value;
    else params[p.slot] = value;
  }
  return {
    bg: cfg.bg,
    colors: cfg.colors,
    speed: speedValue,
    params,
    mouse: cfg.mouse,
    grain: cfg.grain,
    autopilot: cfg.autopilot,
    paused: cfg.paused,
  };
}

/** True when the colours no longer match the preset they came from. */
export function colorsChanged(anim: AnimationDef, cfg: ShaderConfig): boolean {
  const preset = presetColors(anim, cfg.theme);
  return (
    cfg.bg.toLowerCase() !== preset.bg.toLowerCase() ||
    cfg.colors.length !== preset.colors.length ||
    cfg.colors.some((c, i) => c.toLowerCase() !== preset.colors[i].toLowerCase())
  );
}

/** Rounds to the control's step, without float noise like 0.30000000000000004. */
export function snapToStep(value: number, p: { min: number; max: number; step: number }): number {
  const clamped = Math.min(p.max, Math.max(p.min, value));
  const snapped = Math.round((clamped - p.min) / p.step) * p.step + p.min;
  return Number(snapped.toFixed(stepDecimals(p.step)));
}

export function stepDecimals(step: number): number {
  const s = String(step);
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

/** How a value reads in code and on the control. */
export function formatValue(value: number, step: number): string {
  return String(Number(value.toFixed(stepDecimals(step))));
}
