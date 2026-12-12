import type { KxValues } from "@/lib/shaderRuntime";
import { ANIMATION_MAP, defaultConfig, toShaderValues } from "@/lib/animations";
import { FROZEN_LAKE_FRAG } from "@/shaders/home/frozenLake";
import { JELLYFISH_DEEP_FRAG } from "@/shaders/home/jellyfishDeep";
import { RINGED_GIANT_FRAG } from "@/shaders/home/ringedGiant";
import { SKY_LANTERNS_FRAG } from "@/shaders/home/skyLanterns";

/** A scene the homepage hero can show. */
export interface HomeScene {
  id: string;
  name: string;
  frag: string;
  values: KxValues;
  /** The scene's most telling colour. The sections under the hero take it, so the page matches the scene. */
  accent: string;
  /** Three colours from the scene for the glowing bubbles under the hero, where they overlap and mix. */
  aura: [string, string, string];
  /**
   * The colour along the scene's bottom edge, measured from the running shader. The sections under the hero start
   * in it and ease to the page colour, so the scene flows into the page with no seam.
   */
  floor: string;
}

/** The homepage's own scenes: [background, c1, c2, c3, c4] and the shader's three controls. Not on the Components page. */
const scene = (
  id: string,
  name: string,
  frag: string,
  palette: string[],
  params: [number, number, number],
  accent: string,
  aura: [string, string, string],
  floor: string
): HomeScene => ({
  id,
  name,
  frag,
  accent,
  aura,
  floor,
  values: {
    bg: palette[0],
    colors: palette.slice(1),
    speed: 1,
    params,
    mouse: 1,
    grain: 0.2,
    autopilot: true,
    paused: false,
  },
});

const BLOSSOM = ANIMATION_MAP["cherry-blossom"];

/** Cherry Blossom first, as everyone sees it on arrival, then the four homepage-only scenes. */
export const HOME_SCENES: HomeScene[] = [
  { id: BLOSSOM.id, name: BLOSSOM.name, frag: BLOSSOM.frag, values: toShaderValues(BLOSSOM, defaultConfig(BLOSSOM)), accent: "#f472b6", aura: ["#f472b6", "#a78bfa", "#fb7185"], floor: "#380e21" },
  scene("frozen-lake", "Frozen Lake", FROZEN_LAKE_FRAG, ["#040814", "#0a1326", "#7cc8ff", "#f2f7ff", "#2c4a86"], [1, 1, 1], "#7cc8ff", ["#7cc8ff", "#6d7dff", "#5eead4"], "#303b4c"),
  scene("sky-lanterns", "Sky Lanterns", SKY_LANTERNS_FRAG, ["#0a0819", "#8a3350", "#f7a531", "#fff3d1", "#0a0612"], [0.55, 1, 1], "#f7a531", ["#f7a531", "#e0527a", "#ffd166"], "#28141c"),
  scene("jellyfish-deep", "Jellyfish Deep", JELLYFISH_DEEP_FRAG, ["#01050c", "#0b4257", "#b08cff", "#fbd5ff", "#5fe3f5"], [0.55, 1, 1], "#b08cff", ["#b08cff", "#5fe3f5", "#f07cff"], "#03060d"),
  scene("ringed-giant", "Ringed Giant", RINGED_GIANT_FRAG, ["#04030a", "#7c3519", "#f1cd9a", "#fff2da", "#6d8cff"], [1, 1, 1], "#f1cd9a", ["#f1cd9a", "#e0703c", "#6d8cff"], "#06040a"),
];
