import type { WaveConfig } from "@/lib/exportCode";
import { THEME_MAP, WAVE_THEMES } from "@/lib/themes";

export interface AnimationEntry {
  id: string;
  name: string;
  description: string;
  /** Where the card goes: the animation's studio. */
  href: string;
  presetCount: number;
  /** Settings for the card's live preview. */
  preview: WaveConfig;
}

const ocean = THEME_MAP.ocean;

/** Every animation on the Animations page. Add an entry here to add a card. */
export const ANIMATIONS: AnimationEntry[] = [
  {
    id: "gradient-waves",
    name: "Gradient Waves",
    description: "Sculpted WebGL waves with live colour and light controls.",
    href: "/",
    presetCount: WAVE_THEMES.length,
    preview: {
      bg: ocean.bg,
      colors: [...ocean.colors],
      amplitude: ocean.amplitude,
      swell: ocean.swell,
      lightAngle: ocean.lightAngle,
      speed: ocean.speed,
    },
  },
];
