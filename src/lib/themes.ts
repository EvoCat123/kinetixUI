export type ThemeId =
  | "aurora"
  | "ocean"
  | "halos"
  | "penitentes"
  | "obsidian"
  | "sakura";

export interface WaveTheme {
  id: ThemeId;
  name: string;
  /** [deepest valley, primary wave color, glowing crest] */
  colors: [string, string, string];
  /** Dark canvas undertone */
  bg: string;
  amplitude: number; // 1.0 - 4.5
  swell: number; // 15 - 60
  lightAngle: number; // 0 - 360 deg
  speed: number; // 0.05 - 0.8
}

export const WAVE_THEMES: WaveTheme[] = [
  {
    id: "aurora",
    name: "Aurora",
    bg: "#040d0c",
    colors: ["#0f766e", "#10b981", "#a7f3d0"],
    amplitude: 2.4,
    swell: 34,
    lightAngle: 52,
    speed: 0.22,
  },
  {
    id: "ocean",
    name: "Ocean",
    bg: "#040917",
    colors: ["#1d4ed8", "#38bdf8", "#e0f2fe"],
    amplitude: 1.9,
    swell: 26,
    lightAngle: 64,
    speed: 0.18,
  },
  {
    id: "halos",
    name: "Halos",
    bg: "#120905",
    colors: ["#9a3412", "#fb923c", "#fef3c7"],
    amplitude: 3.2,
    swell: 40,
    lightAngle: 60,
    speed: 0.2,
  },
  {
    id: "penitentes",
    name: "Penitentes",
    bg: "#070913",
    colors: ["#4338ca", "#818cf8", "#f1f5f9"],
    amplitude: 3.8,
    swell: 48,
    lightAngle: 42,
    speed: 0.24,
  },
  {
    id: "obsidian",
    name: "Obsidian",
    bg: "#050507",
    colors: ["#27272a", "#52525b", "#e4e4e7"],
    amplitude: 2.3,
    swell: 30,
    lightAngle: 72,
    speed: 0.16,
  },
  {
    id: "sakura",
    name: "Sakura",
    bg: "#13080f",
    colors: ["#9d174d", "#f472b6", "#fce7f3"],
    amplitude: 2.8,
    swell: 36,
    lightAngle: 56,
    speed: 0.2,
  },
];

export const THEME_MAP: Record<ThemeId, WaveTheme> = WAVE_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<ThemeId, WaveTheme>
);
