"use client";

import { BackgroundCanvas } from "@/components/lab/BackgroundCanvas";
import { BG_PRESET_MAP, defaultSettings } from "@/lib/lab/backgrounds";

const PRESET = BG_PRESET_MAP["hologram-mountains"];
// Colourless, a little slower and softer than the studio's version, so it sits behind the work.
const SETTINGS = (() => {
  const s = defaultSettings(PRESET);
  const set = (key: string, v: number) => (s.params[PRESET.params.findIndex((d) => d.key === key)] = v);
  set("speed", 0.35);
  set("scanlines", 0.25);
  set("flicker", 0.15);
  s.finish[2] = 0; // saturation: none
  s.finish[4] = 0.55; // vignette
  return s;
})();

/** The Lab's backdrop: a slow hologram flight over mountain ranges, behind everything, in black and white. */
export function HologramBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
      <BackgroundCanvas preset={PRESET} settings={SETTINGS} scale={0.6} className="opacity-70" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,#120F16_95%)]" />
    </div>
  );
}
