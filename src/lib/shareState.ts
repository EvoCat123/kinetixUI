import {
  ANIMATION_MAP,
  COMMON_PARAMS,
  defaultConfig,
  formatValue,
  snapToStep,
  type AnimationDef,
  type ShaderConfig,
} from "@/lib/animations";
import { THEME_MAP, type ThemeId } from "@/lib/themes";

const HEX = /^[0-9a-f]{6}$/i;

/** Query string (without "?") that reopens this exact look. */
export function encodeShareState(anim: AnimationDef, cfg: ShaderConfig): string {
  const q = new URLSearchParams();
  q.set("a", anim.id);
  q.set("t", cfg.theme);
  q.set("bg", cfg.bg.replace("#", ""));
  q.set("c", cfg.colors.map((c) => c.replace("#", "")).join("-"));
  for (const p of anim.params) q.set(p.key, formatValue(cfg.params[p.key] ?? p.default, p.step));
  q.set("mouse", formatValue(cfg.mouse, COMMON_PARAMS.mouse.step));
  q.set("grain", formatValue(cfg.grain, COMMON_PARAMS.grain.step));
  q.set("auto", cfg.autopilot ? "1" : "0");
  q.set("pause", cfg.paused ? "1" : "0");
  return q.toString();
}

/** Reads a share link. Unknown or out-of-range values fall back to defaults, so a bad link still opens. */
export function decodeShareState(search: string): { anim: AnimationDef; config: ShaderConfig } | null {
  const q = new URLSearchParams(search);
  const anim = ANIMATION_MAP[q.get("a") ?? ""];
  if (!anim) return null;

  const themeParam = q.get("t") ?? "";
  const theme = (themeParam in THEME_MAP ? themeParam : anim.defaultTheme) as ThemeId;
  const config = defaultConfig(anim, theme);

  const bg = q.get("bg");
  if (bg && HEX.test(bg)) config.bg = `#${bg.toLowerCase()}`;
  // Links made before an animation gained extra colours carry only three; the rest keep the preset's.
  const colors = (q.get("c") ?? "").split("-");
  if (colors.length >= 3 && colors.length <= config.colors.length && colors.every((c) => HEX.test(c))) {
    colors.forEach((c, i) => (config.colors[i] = `#${c.toLowerCase()}`));
  }

  const num = (key: string, range: { min: number; max: number; step: number }, fallback: number) => {
    const raw = q.get(key);
    const n = raw === null || raw.trim() === "" ? NaN : Number(raw);
    return Number.isFinite(n) ? snapToStep(n, range) : fallback;
  };
  for (const p of anim.params) config.params[p.key] = num(p.key, p, p.default);
  config.mouse = num("mouse", COMMON_PARAMS.mouse, config.mouse);
  config.grain = num("grain", COMMON_PARAMS.grain, config.grain);
  if (q.has("auto")) config.autopilot = q.get("auto") !== "0";
  if (q.has("pause")) config.paused = q.get("pause") === "1";

  return { anim, config };
}
