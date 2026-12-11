import type { KxValues } from "@/lib/shaderRuntime";
import { THEME_MAP, type ThemeId } from "@/lib/themes";
import { HYPERSPEED_WARP_FRAG } from "@/shaders/hyperspeedWarp";
import { LIQUID_CHROME_FRAG } from "@/shaders/liquidChrome";
import { NEON_TOPOGRAPHY_FRAG } from "@/shaders/neonTopography";
import { THERMAL_LED_FRAG } from "@/shaders/thermalLed";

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
  /** Which release it shipped in. */
  batch: number;
  defaultTheme: ThemeId;
  /** Names for [bg, colors[0], colors[1], colors[2]] in this animation. */
  colorLabels: [string, string, string, string];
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
  colors: [string, string, string];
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
    id: "thermal-led",
    name: "Thermal LED Matrix",
    componentName: "ThermalLED",
    tagline: "Heat-map LED wall",
    description:
      "A grid of rounded LEDs in dark recessed bezels, lit by flowing plasma, with a glowing heat trail that follows the cursor.",
    batch: 1,
    defaultTheme: "halos",
    colorLabels: ["Base", "Cool", "Warm", "Hot"],
    params: [
      { key: "density", label: "Density", min: 12, max: 72, step: 1, default: 34, slot: 0, doc: "LED rows down the canvas" },
      speed(0.6),
      { key: "heatRadius", label: "Heat Radius", min: 0.04, max: 0.4, step: 0.01, default: 0.16, slot: 1, doc: "Size of the cursor's heat trail" },
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Light spilling out of lit LEDs" },
    ],
    frag: THERMAL_LED_FRAG,
  },
  {
    id: "liquid-chrome",
    name: "Liquid Chrome",
    componentName: "LiquidChrome",
    tagline: "Molten mirror metal",
    description:
      "A warped, flowing metal surface with exact surface normals, Fresnel rim light, sharp highlights and ripples that follow the cursor.",
    batch: 1,
    defaultTheme: "obsidian",
    colorLabels: ["Base", "Shadow", "Body", "Shine"],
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
    batch: 1,
    defaultTheme: "penitentes",
    colorLabels: ["Space", "Trail", "Streak", "Core"],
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

/** An animation's look before anyone touches it. */
export function defaultConfig(anim: AnimationDef, theme: ThemeId = anim.defaultTheme): ShaderConfig {
  const t = THEME_MAP[theme];
  return {
    theme,
    bg: t.bg,
    colors: [...t.colors],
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
export function colorsChanged(cfg: ShaderConfig): boolean {
  const t = THEME_MAP[cfg.theme];
  return (
    cfg.bg.toLowerCase() !== t.bg.toLowerCase() ||
    cfg.colors.some((c, i) => c.toLowerCase() !== t.colors[i].toLowerCase())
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
