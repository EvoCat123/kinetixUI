/** Colour mixing for the Lab: blends, harmonies, tints and shades, and hue/saturation/lightness shifts. */

import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl, type Rgb } from "@/lib/color";

export type MixMode = "rgb" | "perceptual";

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const unlin = (c: number) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** sRGB to OKLab, which blends the way eyes expect: no muddy middle between complementary colours. */
function toOklab([r8, g8, b8]: Rgb): [number, number, number] {
  const r = lin(r8);
  const g = lin(g8);
  const b = lin(b8);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, A, B]: [number, number, number]): Rgb {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    unlin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    unlin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    unlin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

/** `t` of the way from a to b: 0 is a, 1 is b. */
export function mixColors(a: string, b: string, t: number, mode: MixMode = "perceptual"): string {
  const k = Math.min(1, Math.max(0, t));
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (mode === "rgb") return rgbToHex([0, 1, 2].map((i) => ra[i] + (rb[i] - ra[i]) * k) as Rgb);
  const la = toOklab(ra);
  const lb = toOklab(rb);
  return rgbToHex(fromOklab([0, 1, 2].map((i) => la[i] + (lb[i] - la[i]) * k) as [number, number, number]));
}

/** Colours evenly spaced from a to b, both ends included. */
export function mixSteps(a: string, b: string, count: number, mode: MixMode = "perceptual"): string[] {
  const n = Math.max(2, Math.round(count));
  return Array.from({ length: n }, (_, i) => mixColors(a, b, i / (n - 1), mode));
}

/** The colour with its hue turned, saturation and lightness moved by the given amounts (-1 to 1). */
export function adjustColor(hex: string, { hue = 0, sat = 0, light = 0 }: { hue?: number; sat?: number; light?: number }) {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return rgbToHex(hslToRgb((((h + hue) % 360) + 360) % 360, clamp(s + sat), clamp(l + light)));
}

export interface Harmony {
  id: string;
  name: string;
  colors: string[];
}

/** Colour-wheel partners of a colour. */
export function harmonies(hex: string): Harmony[] {
  const turn = (deg: number) => adjustColor(hex, { hue: deg });
  return [
    { id: "complementary", name: "Complementary", colors: [hex, turn(180)] },
    { id: "analogous", name: "Analogous", colors: [turn(-30), hex, turn(30)] },
    { id: "triad", name: "Triad", colors: [hex, turn(120), turn(240)] },
    { id: "split", name: "Split", colors: [hex, turn(150), turn(210)] },
    { id: "square", name: "Square", colors: [hex, turn(90), turn(180), turn(270)] },
    {
      id: "tints",
      name: "Tints & shades",
      colors: [mixColors(hex, "#000000", 0.6), mixColors(hex, "#000000", 0.3), hex, mixColors(hex, "#ffffff", 0.35), mixColors(hex, "#ffffff", 0.7)],
    },
  ];
}

/** A random pleasant colour: any hue, fairly saturated, mid lightness. */
export function randomColor(rand: () => number = Math.random): string {
  return rgbToHex(hslToRgb(rand() * 360, 0.55 + rand() * 0.4, 0.45 + rand() * 0.2));
}
