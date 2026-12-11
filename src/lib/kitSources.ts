/**
 * Loads a kit component's source text only when someone copies it, so a page doesn't carry the text of every
 * component. The files come from scripts/gen-component-source.mjs.
 */
const SOURCES: Record<string, () => Promise<{ source: string }>> = {
  GoldFoilTicket: () => import("@/generated/kit/GoldFoilTicket"),
  HoloCoupon: () => import("@/generated/kit/HoloCoupon"),
  LuggageScan: () => import("@/generated/kit/LuggageScan"),
  WatchMovement: () => import("@/generated/kit/WatchMovement"),
  InstantClassic: () => import("@/generated/kit/InstantClassic"),
  DarkroomTray: () => import("@/generated/kit/DarkroomTray"),
  GooeyMessenger: () => import("@/generated/kit/GooeyMessenger"),
  ComicBalloons: () => import("@/generated/kit/ComicBalloons"),
  ApertureIris: () => import("@/generated/kit/ApertureIris"),
  LouvreBlinds: () => import("@/generated/kit/LouvreBlinds"),
  CassetteDeck: () => import("@/generated/kit/CassetteDeck"),
  ReelToReel: () => import("@/generated/kit/ReelToReel"),
  ThermalCamera: () => import("@/generated/kit/ThermalCamera"),
  LiquidCrystal: () => import("@/generated/kit/LiquidCrystal"),
  FridgePoetry: () => import("@/generated/kit/FridgePoetry"),
  IronFilings: () => import("@/generated/kit/IronFilings"),
  DuneNight: () => import("@/generated/kit/DuneNight"),
  TideClock: () => import("@/generated/kit/TideClock"),
};

export const KIT_SOURCE_NAMES = Object.keys(SOURCES);

/** The component's file as it is on the site, and the shared runtime it imports. */
export async function loadKitSource(componentName: string): Promise<{ component: string; runtime: string }> {
  const load = SOURCES[componentName];
  if (!load) throw new Error(`No source for ${componentName}`);
  const [{ source }, { kitRuntimeSource }] = await Promise.all([load(), import("@/generated/kitRuntimeSource")]);
  return { component: source, runtime: kitRuntimeSource };
}
