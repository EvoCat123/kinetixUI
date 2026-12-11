import type { WaveConfig } from "@/lib/exportCode";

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

/**
 * Every animation on the Animations page. Add an entry here to add a card.
 * Gradient Waves is left out: it is the homepage.
 */
export const ANIMATIONS: AnimationEntry[] = [];
