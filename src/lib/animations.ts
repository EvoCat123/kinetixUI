import type { KxValues } from "@/lib/shaderRuntime";
import { THEME_MAP, type ThemeId, type WaveTheme } from "@/lib/themes";
import { CHERRY_BLOSSOM_FRAG } from "@/shaders/cherryBlossom";
import { EVENT_HORIZON_FRAG } from "@/shaders/eventHorizon";
import { FIREFLY_FOREST_FRAG } from "@/shaders/fireflyForest";
import { HALFTONE_PULSE_FRAG } from "@/shaders/halftonePulse";
import { HYPERSPEED_WARP_FRAG } from "@/shaders/hyperspeedWarp";
import { JULIA_BLOOM_FRAG } from "@/shaders/juliaBloom";
import { LIQUID_CHROME_FRAG } from "@/shaders/liquidChrome";
import { MOUNTAIN_MIST_FRAG } from "@/shaders/mountainMist";
import { NEON_TOPOGRAPHY_FRAG } from "@/shaders/neonTopography";
import { NORTHERN_LIGHTS_FRAG } from "@/shaders/northernLights";
import { RAIN_ON_GLASS_FRAG } from "@/shaders/rainOnGlass";
import { SUNSET_GRID_FRAG } from "@/shaders/sunsetGrid";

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

const BATCH_2: AnimationDef[] = [
  {
    id: "cherry-blossom",
    name: "Cherry Blossom",
    componentName: "CherryBlossom",
    tagline: "Sakura petals on the wind",
    description:
      "A moonlit flowering branch with sakura petals spinning and flipping as they fall in three depths, swirled by a gust that follows the cursor.",
    category: "Nature",
    batch: 2,
    defaultTheme: "sakura",
    colorLabels: ["Sky", "Bark", "Petals", "Light"],
    params: [
      { key: "petals", label: "Petals", min: 0, max: 1, step: 0.01, default: 0.6, slot: 0, doc: "How many petals are falling" },
      { key: "wind", label: "Wind", min: 0, max: 2, step: 0.05, default: 0.8, slot: 1, doc: "How hard the petals blow sideways" },
      speed(0.6),
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Moonlight and bokeh glow" },
    ],
    frag: CHERRY_BLOSSOM_FRAG,
  },
  {
    id: "event-horizon",
    name: "Event Horizon",
    componentName: "EventHorizon",
    tagline: "Black hole bending light",
    description:
      "A black hole with a spinning accretion disk, traced ray by ray as gravity bends the light, so the far side of the disk wraps over and under the hole. The cursor orbits the camera.",
    category: "Space",
    batch: 2,
    defaultTheme: "halos",
    colorLabels: ["Space", "Outer", "Disk", "Hot", "Stars"],
    extraColors: (t) => [t.colors[2]],
    params: [
      { key: "diskSize", label: "Disk Size", min: 0, max: 1, step: 0.01, default: 0.6, slot: 0, doc: "How far the disk reaches" },
      { key: "tilt", label: "Tilt", min: 0, max: 1, step: 0.01, default: 0.3, slot: 1, doc: "Camera height above the disk" },
      speed(0.6),
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Photon ring and disk glow" },
    ],
    frag: EVENT_HORIZON_FRAG,
  },
  {
    id: "mountain-mist",
    name: "Mountain Mist",
    componentName: "MountainMist",
    tagline: "Peaks in a sea of cloud",
    description:
      "Snow-capped alpine ranges standing in a sea of cloud at sunrise, with rolling mist in every valley, shafts of light through the haze and fog drifting across the front. The cursor looks around and parts the fog.",
    category: "Nature",
    batch: 2,
    defaultTheme: "ocean",
    colorLabels: ["Sky", "Ridges", "Haze", "Sun"],
    params: [
      { key: "mist", label: "Mist", min: 0, max: 1, step: 0.01, default: 0.7, slot: 0, doc: "Haze and fog between the ranges" },
      { key: "ruggedness", label: "Ruggedness", min: 0, max: 1, step: 0.01, default: 0.5, slot: 1, doc: "Rolling hills (0) to sharp peaks (1)" },
      speed(0.5),
      { key: "sunHeight", label: "Sun Height", min: 0, max: 1, step: 0.01, default: 0.45, slot: 2, doc: "How high the sun sits" },
    ],
    frag: MOUNTAIN_MIST_FRAG,
  },
  {
    id: "northern-lights",
    name: "Northern Lights",
    componentName: "NorthernLights",
    tagline: "Aurora over a still lake",
    description:
      "A living aurora traced in 3D over a frozen lake, its curtains of fine rays wandering, folding and flaring wherever they like, framed by snowy pines. The cursor pulls and brightens them.",
    category: "Nature",
    batch: 2,
    defaultTheme: "aurora",
    colorLabels: ["Night", "High", "Curtain", "Edge"],
    params: [
      { key: "intensity", label: "Intensity", min: 0, max: 2, step: 0.05, default: 1, slot: 0, doc: "Brightness of the aurora" },
      { key: "ripple", label: "Ripple", min: 0, max: 2, step: 0.05, default: 1, slot: 1, doc: "How much the curtains fold and wander" },
      speed(0.6),
      { key: "altitude", label: "Height", min: 0, max: 1, step: 0.01, default: 0.5, slot: 2, doc: "How high the curtains hang" },
    ],
    frag: NORTHERN_LIGHTS_FRAG,
  },
  {
    id: "rain-on-glass",
    name: "Rain on Glass",
    componentName: "RainOnGlass",
    tagline: "A rainy drive through the mountains",
    description:
      "The rain-streaked side window of a car on a drive through the mountains: misty ranges, forested hills and roadside pines slide past out of focus while sharp drops are pushed back along the glass, each one a lens showing the view upside down. The cursor wipes the glass clear.",
    category: "Weather",
    batch: 2,
    defaultTheme: "ocean",
    colorLabels: ["Night", "Hills", "Mist", "Light"],
    params: [
      { key: "rain", label: "Rain", min: 0, max: 1, step: 0.01, default: 0.6, slot: 0, doc: "How much water is on the glass" },
      { key: "blur", label: "Blur", min: 0, max: 1, step: 0.01, default: 0.5, slot: 1, doc: "How out of focus the view outside is" },
      speed(1),
      { key: "dropSize", label: "Drop Size", min: 0.5, max: 2, step: 0.05, default: 1, slot: 2, doc: "Size of the drops" },
    ],
    frag: RAIN_ON_GLASS_FRAG,
  },
  {
    id: "firefly-forest",
    name: "Firefly Forest",
    componentName: "FireflyForest",
    tagline: "Fireflies in a foggy pine wood",
    description:
      "Fireflies looping through a foggy pine wood under the moon, each with a glowing tail, a light trail and a quick flash and slow fade. Near the cursor they swarm around it and flash in step; move it fast and they scatter.",
    category: "Nature",
    batch: 2,
    defaultTheme: "aurora",
    colorLabels: ["Night", "Forest", "Glow", "Moon", "Fireflies"],
    extraColors: () => ["#e6ff7a"],
    params: [
      { key: "fireflies", label: "Fireflies", min: 0, max: 1, step: 0.01, default: 0.55, slot: 0, doc: "How many fireflies there are" },
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 1, doc: "Firefly glow" },
      speed(0.7),
      { key: "fog", label: "Fog", min: 0, max: 1, step: 0.01, default: 0.5, slot: 2, doc: "Fog between the trees" },
    ],
    frag: FIREFLY_FOREST_FRAG,
  },
  {
    id: "sunset-grid",
    name: "Sunset Grid",
    componentName: "SunsetGrid",
    tagline: "Retro neon horizon",
    description:
      "A neon floor grid rushing toward you under a striped sun and glowing mountains, with lines that stay crisp all the way to the horizon. The cursor steers and banks the view.",
    category: "Retro",
    batch: 2,
    defaultTheme: "sakura",
    colorLabels: ["Sky", "Grid", "Sun", "Sun Top"],
    params: [
      { key: "gridDensity", label: "Grid Density", min: 0.4, max: 2.5, step: 0.05, default: 1, slot: 0, doc: "How tightly the grid lines are packed" },
      { key: "sunSize", label: "Sun Size", min: 0, max: 1, step: 0.01, default: 0.5, slot: 1, doc: "Size of the sun" },
      speed(0.6),
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Neon and sun glow" },
    ],
    frag: SUNSET_GRID_FRAG,
  },
  {
    id: "halftone-pulse",
    name: "Halftone Pulse",
    componentName: "HalftonePulse",
    tagline: "Printed dots breathing in waves",
    description:
      "A printed halftone screen whose dots swell and shrink with interfering waves. The cursor sends out rings, and moving it leaves ripples behind.",
    category: "Patterns",
    batch: 2,
    defaultTheme: "obsidian",
    colorLabels: ["Paper", "Low", "Mid", "High"],
    params: [
      { key: "dotSize", label: "Dot Size", min: 0.5, max: 3, step: 0.05, default: 1, slot: 0, doc: "Size of the dot grid" },
      { key: "waveScale", label: "Wave Scale", min: 0.3, max: 3, step: 0.05, default: 1, slot: 1, doc: "How tight the waves are" },
      speed(0.7),
      { key: "angle", label: "Angle", min: 0, max: 90, step: 1, default: 30, slot: 2, doc: "Screen angle in degrees" },
    ],
    frag: HALFTONE_PULSE_FRAG,
  },
  {
    id: "julia-bloom",
    name: "Julia Bloom",
    componentName: "JuliaBloom",
    tagline: "A fractal that keeps changing",
    description:
      "A Julia set fractal that keeps changing shape as its constant travels along the edge of the Mandelbrot set, with glowing filaments. The cursor reshapes it.",
    category: "Fractals",
    batch: 2,
    defaultTheme: "ocean",
    colorLabels: ["Base", "Edge", "Body", "Core"],
    params: [
      { key: "zoom", label: "Zoom", min: 0.5, max: 4, step: 0.05, default: 1, slot: 0, doc: "How close you are" },
      { key: "detail", label: "Detail", min: 24, max: 200, step: 4, default: 96, slot: 1, doc: "Iterations: more shows finer detail but costs more" },
      speed(0.5),
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, default: 1, slot: 2, doc: "Filament glow" },
    ],
    frag: JULIA_BLOOM_FRAG,
  },
];

/**
 * Every animation on the Animations page, in picker order. To add a batch: write each shader in src/shaders/
 * (start it with `withPrelude`), describe it like the entries above, and append the list here.
 * Gradient Waves is left out: it is the homepage.
 */
export const ANIMATIONS: AnimationDef[] = [...BATCH_1, ...BATCH_2];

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
