/**
 * The colours of the interactive components. Each file in src/components/kit/ starts with a block like
 *
 *   export const goldFoilTicketColors = {
 *     backdrop: "#1b1526",
 *     foil: "#d9a943",
 *   };
 *
 * and takes `colors` (any of them) as a prop. The site reads the block to build the colour editor, and the copied
 * file is the component with the picked colours written into the block, so it looks the way it did on the site.
 */

import { THEME_MAP, WAVE_THEMES, type ThemeId } from "@/lib/themes";

/** "GoldFoilTicket" → "goldFoilTicketColors": the name of a component's colours block. */
export function kitColorsName(componentName: string): string {
  return `${componentName[0].toLowerCase()}${componentName.slice(1)}Colors`;
}

const LINE = /^\s*([a-z]+): "(#[0-9a-f]{6})",\s*$/;

/** Where the block's body is in the source: the text between `{` and `};`. */
function findBlock(source: string, componentName: string): { start: number; end: number } | null {
  const head = `export const ${kitColorsName(componentName)} = {\n`;
  const at = source.indexOf(head);
  if (at === -1) return null;
  const start = at + head.length;
  const end = source.indexOf("\n};", start);
  return end === -1 ? null : { start, end };
}

/** A component's colours, in order, from its source; null when it has no well-formed block. */
export function readKitColors(source: string, componentName: string): Record<string, string> | null {
  const block = findBlock(source, componentName);
  if (!block) return null;
  const colors: Record<string, string> = {};
  for (const line of source.slice(block.start, block.end).split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("/**") || trimmed.startsWith("*") || trimmed.startsWith("//")) continue;
    const m = line.match(LINE);
    if (!m) return null;
    colors[m[1]] = m[2];
  }
  return Object.keys(colors).length > 0 ? colors : null;
}

/** The source with some of its colours changed. Keys it doesn't have, and values that aren't "#rrggbb", are skipped. */
export function withKitColors(source: string, componentName: string, colors: Record<string, string>): string {
  const block = findBlock(source, componentName);
  if (!block) return source;
  const body = source
    .slice(block.start, block.end)
    .split("\n")
    .map((line) => {
      const m = line.match(LINE);
      const next = m ? colors[m[1]]?.toLowerCase() : undefined;
      return m && next && /^#[0-9a-f]{6}$/.test(next) ? line.replace(m[2], next) : line;
    })
    .join("\n");
  return source.slice(0, block.start) + body + source.slice(block.end);
}

/** "backdrop" → "Backdrop": a colour's name on its swatch. */
export function kitColorLabel(key: string): string {
  return key[0].toUpperCase() + key.slice(1);
}

/**
 * How a colour follows the site's presets (Aurora, Ocean…): the preset's dark background, deep, main or light colour,
 * or "keep" to stay as it comes (paper, ink, anything that must stay readable).
 */
export type KitColorRole = "bg" | "deep" | "main" | "light" | "keep";

/** "original" is the component's own colours; the rest are the site's themes. */
export type KitPresetId = "original" | ThemeId;

/** What was picked for a component on the site: a preset, and its colours (edited or not). */
export interface KitLook {
  preset: KitPresetId;
  colors: Record<string, string>;
}

export const KIT_PRESETS: { id: KitPresetId; name: string }[] = [
  { id: "original", name: "Original" },
  ...WAVE_THEMES.map((t) => ({ id: t.id, name: t.name })),
];

/** Each component's colours' roles, by component name. A colour with no role keeps its own colour. */
export const KIT_COLOR_ROLES: Record<string, Record<string, KitColorRole>> = {
  GoldFoilTicket: { backdrop: "bg", paper: "keep", foil: "main", banner: "deep", badges: "deep" },
  ComicBalloons: { sky: "deep", cat: "light", robot: "main", balloon: "keep", caption: "light" },
  // The blades take the deep colour, so they stay tinted metal rather than going bright.
  ApertureIris: { backdrop: "bg", blades: "deep", body: "keep" },
  DarkroomTray: { backdrop: "bg", safelight: "main", timer: "main" },
  // A dark wall would hide the window's recess, so the wall takes the deep colour and the wood stays wood.
  LouvreBlinds: { wall: "deep", wood: "keep", paper: "light", sun: "main" },
  ThermalCamera: { cold: "bg", cool: "deep", warm: "deep", hot: "main", hottest: "light" },
  // A lit tabletop on near-black loses its light and shadows, so the table takes the deep colour.
  InstantClassic: { backdrop: "deep", body: "light", trim: "bg", paper: "keep", button: "main" },
  WatchMovement: { backdrop: "bg", strap: "main", case: "keep", dial: "keep", blueprint: "deep" },
  // The X-ray screen keeps its navy, so it doesn't melt into a near-black wall.
  LuggageScan: { wall: "bg", suitcase: "deep", screen: "keep", lens: "main" },
  // The accent is also text on white paper, so it takes the deep colour: the main ones read poorly there.
  HoloCoupon: { backdrop: "bg", paper: "keep", accent: "deep", ink: "keep" },
  TideClock: { backdrop: "bg", sky: "main", sea: "deep", frame: "keep" },
  CassetteDeck: { backdrop: "bg", body: "keep", label: "light", ink: "deep", tape: "deep" },
  ReelToReel: { backdrop: "bg", body: "deep", reels: "keep", tape: "keep", meters: "light" },
  LiquidCrystal: { surface: "bg", cool: "deep", warm: "main", hot: "light", light: "keep" },
  FridgePoetry: { door: "main", magnets: "light", ink: "keep" },
  // Sand stays sand; the night around it changes.
  DuneNight: { backdrop: "bg", sky: "bg", horizon: "deep", sand: "keep" },
  GooeyMessenger: { backdrop: "bg", received: "light", sent: "deep", accent: "main" },
  IronFilings: { paper: "light", filings: "deep", north: "main", south: "keep" },
};

/** A component's colours under a preset. */
export function kitPresetColors(
  componentName: string,
  defaults: Record<string, string>,
  preset: KitPresetId
): Record<string, string> {
  if (preset === "original") return { ...defaults };
  const t = THEME_MAP[preset];
  const roles = KIT_COLOR_ROLES[componentName] ?? {};
  const pick: Record<KitColorRole, (own: string) => string> = {
    bg: () => t.bg,
    deep: () => t.colors[0],
    main: () => t.colors[1],
    light: () => t.colors[2],
    keep: (own) => own,
  };
  return Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, pick[roles[k] ?? "keep"](v)]));
}

/** Colours for a link: each value without its "#", in the swatches' order ("1b1526-f1e6cc-d9a943"). */
export function encodeKitColors(defaults: Record<string, string>, colors: Record<string, string>): string {
  return Object.keys(defaults)
    .map((k) => (colors[k] ?? defaults[k]).slice(1))
    .join("-");
}

/** Colours from a link, or null if it doesn't fit this component. */
export function decodeKitColors(defaults: Record<string, string>, value: string | null): Record<string, string> | null {
  const keys = Object.keys(defaults);
  const parts = (value ?? "").toLowerCase().split("-");
  if (parts.length !== keys.length || !parts.every((p) => /^[0-9a-f]{6}$/.test(p))) return null;
  return Object.fromEntries(keys.map((k, i) => [k, `#${parts[i]}`]));
}
