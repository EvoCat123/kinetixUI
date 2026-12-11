/** Colour maths for the picker. Hue is in degrees (0–360); saturation, value and lightness are 0–1. */

export type ColorFormat = "hex" | "rgb" | "hsl";

export interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** Red, green, blue in 0–255. */
export type Rgb = [number, number, number];

/** "#abc", "abc" or "#AABBCC" become "#aabbcc". Anything else is null. */
export function normalizeHex(input: string): string | null {
  const s = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) {
    return `#${s
      .split("")
      .map((c) => c + c)
      .join("")}`.toLowerCase();
  }
  if (/^[0-9a-f]{6}$/i.test(s)) return `#${s}`.toLowerCase();
  return null;
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt((normalizeHex(hex) ?? "#000000").slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: Rgb): string {
  return `#${rgb
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

/** Hue of an rgb colour in 0–1 channels, in degrees. Grey has hue 0. */
function hueOf(r: number, g: number, b: number, max: number, d: number): number {
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

export function rgbToHsv([r255, g255, b255]: Rgb): Hsv {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  return { h: hueOf(r, g, b, max, d), s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return [f(5), f(3), f(1)];
}

export const hexToHsv = (hex: string): Hsv => rgbToHsv(hexToRgb(hex));
export const hsvToHex = (hsv: Hsv): string => rgbToHex(hsvToRgb(hsv));

/** [hue in degrees, saturation 0–1, lightness 0–1] */
export function rgbToHsl([r255, g255, b255]: Rgb): [number, number, number] {
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return [hueOf(r, g, b, max, d), s, l];
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
  };
  return [f(0), f(8), f(4)];
}

/** How a colour reads in the picker's text field. */
export function formatColor(hex: string, format: ColorFormat): string {
  const clean = normalizeHex(hex) ?? "#000000";
  if (format === "hex") return clean;
  const rgb = hexToRgb(clean);
  if (format === "rgb") return rgb.join(", ");
  const [h, s, l] = rgbToHsl(rgb);
  return `${Math.round(h) % 360}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%`;
}

/**
 * Reads what someone typed or pasted. Takes the field's own format ("#d6f2ef", "214, 242, 239" or "174, 55%, 89%")
 * and also rgb(…) / hsl(…) in any format. Returns a hex colour, or null if it isn't one yet.
 */
export function parseColor(text: string, format: ColorFormat = "hex"): string | null {
  const t = text.trim().toLowerCase();
  const fn = t.startsWith("rgb") ? "rgb" : t.startsWith("hsl") ? "hsl" : null;
  if (!fn && (format === "hex" || t.startsWith("#"))) return normalizeHex(t);

  const nums = t.match(/-?\d*\.?\d+/g)?.map(Number);
  if (!nums || nums.length < 3 || nums.length > 4 || nums.some((n) => !Number.isFinite(n))) return null;
  const [a, b, c] = nums;

  if ((fn ?? format) === "hsl") {
    if (b < 0 || b > 100 || c < 0 || c > 100) return null;
    return rgbToHex(hslToRgb(((a % 360) + 360) % 360, b / 100, c / 100));
  }
  if ([a, b, c].some((n) => n < 0 || n > 255)) return null;
  return rgbToHex([a, b, c]);
}

/** Black or white, whichever has more contrast on this background (WCAG relative luminance). */
export function textOn(hex: string): "#000000" | "#ffffff" {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  const l = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? "#000000" : "#ffffff";
}
