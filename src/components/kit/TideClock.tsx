"use client";

/**
 * TideClock — A live desktop wallpaper over the sea that follows the time of day, dawn to stars.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#wallpapers
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitClamp, kitGl, kitMount, kitShade, type Kit, type KitApi, type KitViewGL } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const tideClockColors = {
  /** The dark room behind the monitor. */
  backdrop: "#1b1826",
  /** The sky at midday; the sky at every other hour is tinted to match. */
  sky: "#1f62c4",
  /** The sea at midday; the sea at every other hour is tinted to match. */
  sea: "#0f467f",
  /** The monitor's metal rim and stand. */
  frame: "#c8cace",
};
export type TideClockColors = typeof tideClockColors;

export interface TideClockProps {
  /** Change any of its colours; the rest keep their defaults (see tideClockColors). */
  colors?: Partial<TideClockColors>;
  className?: string;
  style?: CSSProperties;
}

export function TideClock({ colors, className, style }: TideClockProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...tideClockColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as TideClockColors;
    return kitMount(el, (kit) => tideClock(kit, { colors: c }));
  }, [palette]);
  return (
    <div
      ref={ref}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        ...style,
      }}
    />
  );
}

const FONTS =
  "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@500;700&family=JetBrains+Mono:wght@700&display=swap');";

const CSS = `
.tide-clock-stage, .tide-clock-stage *, .tide-clock-stage *::before, .tide-clock-stage *::after { box-sizing: border-box; }
.tide-clock-stage { position: absolute; inset: 0; -webkit-font-smoothing: antialiased; background: var(--tc-backdrop); }
.tide-clock-wrap { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.tide-clock-monitor { position: relative; width: calc(var(--sw) + 20px); height: calc(var(--sh) + 20px); padding: 2px; border-radius: 14px;
  background: var(--tc-frame);
  box-shadow: 0 26px 50px -18px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(0, 0, 0, 0.5); }
.tide-clock-bezel { width: 100%; height: 100%; border-radius: 12px; background: #050506; padding: 8px; }
.tide-clock-screen { position: relative; width: var(--sw); height: var(--sh); border-radius: 4px; overflow: hidden; background: #0b1230; isolation: isolate; }
.tide-clock-screen > :not(canvas) { position: absolute; z-index: 2; }
.tide-clock-menubar { left: 0; right: 0; top: 0; height: var(--mb); display: flex; align-items: center; justify-content: space-between;
  padding: 0 calc(var(--mb) * 0.55); color: rgba(255, 255, 255, 0.94); white-space: nowrap; overflow: hidden; pointer-events: none;
  font: 500 var(--mbf) / 1 Inter, system-ui, sans-serif; text-shadow: 0 0 6px rgba(0, 0, 0, 0.25);
  background: rgba(12, 16, 34, 0.16); backdrop-filter: blur(14px) saturate(1.5); -webkit-backdrop-filter: blur(14px) saturate(1.5); }
.tide-clock-menubar .l, .tide-clock-menubar .r { display: flex; align-items: center; gap: calc(var(--mbf) * 1.25); }
.tide-clock-menubar b { font-weight: 700; }
.tide-clock-menubar svg { height: calc(var(--mbf) * 1.05); width: auto; display: block; }
.tide-clock-menubar .clock { font-variant-numeric: tabular-nums; }
.tide-clock-dock { left: 50%; bottom: calc(var(--sh) * 0.022); transform: translateX(-50%); display: flex; gap: calc(var(--di) * 0.22);
  padding: calc(var(--di) * 0.17); border-radius: calc(var(--di) * 0.38); pointer-events: none;
  background: rgba(255, 255, 255, 0.16); box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.28), 0 6px 18px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(16px) saturate(1.6); -webkit-backdrop-filter: blur(16px) saturate(1.6); }
.tide-clock-dock i { width: var(--di); height: var(--di); border-radius: calc(var(--di) * 0.25); display: grid; place-items: center;
  box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.32), 0 1px 3px rgba(0, 0, 0, 0.22);
  color: #fff; font: 700 calc(var(--di) * 0.46) / 1 Inter, system-ui, sans-serif; font-style: normal; }
.tide-clock-glare { inset: 0; pointer-events: none; background: linear-gradient(122deg, rgba(255, 255, 255, 0.075) 0%, rgba(255, 255, 255, 0) 36%); }
.tide-clock-neck { width: calc(var(--sw) * 0.15); height: var(--neck); background: var(--tc-neck);
  clip-path: polygon(10% 0, 90% 0, 100% 100%, 0 100%); }
.tide-clock-base { width: calc(var(--sw) * 0.3); height: 7px; border-radius: 3px 3px 6px 6px;
  background: var(--tc-base); box-shadow: 0 10px 16px -6px rgba(0, 0, 0, 0.8); }
.tide-clock-controls { margin-top: var(--gap); width: calc(var(--sw) + 20px); height: 46px; display: flex; align-items: center; gap: 12px;
  padding: 0 8px 0 14px; border-radius: 14px; background: rgba(255, 255, 255, 0.035); border: 1px solid rgba(167, 139, 250, 0.14); }
.tide-clock-time { flex: none; min-width: 44px; color: #fff; font: 700 13px / 1 "JetBrains Mono", ui-monospace, monospace;
  font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.tide-clock-range { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; height: 26px; margin: 0; padding: 0; border: 0;
  background: transparent; cursor: pointer; }
.tide-clock-range:focus { outline: none; }
.tide-clock-range::-webkit-slider-runnable-track { height: 6px; border-radius: 99px; background: var(--tc-grad);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08); }
.tide-clock-range::-webkit-slider-thumb { -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%;
  background: #fff; box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.16), 0 2px 8px rgba(0, 0, 0, 0.5); transition: transform 0.15s; }
.tide-clock-range:active::-webkit-slider-thumb { transform: scale(1.12); }
.tide-clock-range:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px rgba(167, 139, 250, 0.6), 0 2px 8px rgba(0, 0, 0, 0.5); }
.tide-clock-range::-moz-range-track { height: 6px; border-radius: 99px; background: var(--tc-grad); }
.tide-clock-range::-moz-range-thumb { width: 18px; height: 18px; border: 0; border-radius: 50%; background: #fff;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.16), 0 2px 8px rgba(0, 0, 0, 0.5); }
.tide-clock-follow { flex: none; display: flex; align-items: center; gap: 7px; height: 30px; margin: 0; padding: 0 11px; border-radius: 9px; cursor: pointer;
  border: 1px solid rgba(255, 255, 255, 0.1); background: rgba(255, 255, 255, 0.05); color: #a1a1aa;
  font: 500 12px / 1 Inter, system-ui, sans-serif; white-space: nowrap; transition: background-color 0.15s, color 0.15s, transform 0.1s; }
.tide-clock-follow:hover { background: rgba(255, 255, 255, 0.09); color: #e4e4e7; }
.tide-clock-follow:active { transform: scale(0.96); }
.tide-clock-follow:focus-visible { outline: 2px solid rgba(167, 139, 250, 0.7); outline-offset: 2px; }
.tide-clock-follow .dot { width: 7px; height: 7px; border-radius: 50%; background: #52525b; transition: background-color 0.2s, box-shadow 0.2s; }
.tide-clock-follow[aria-pressed="true"] { color: #fff; }
.tide-clock-follow[aria-pressed="true"] .dot { background: #4ade80; box-shadow: 0 0 8px #4ade80; }
.tide-clock-narrow .tide-clock-follow .long { display: none; }
.tide-clock-follow .short { display: none; }
.tide-clock-narrow .tide-clock-follow .short { display: inline; }
.tide-clock-nogl { position: absolute; inset: 0; display: grid; place-items: center; color: #a1a1aa; font: 500 12px Inter, system-ui, sans-serif; }
`;

const GLSL_COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm5(vec2 p){ float v = 0.0; float a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = m * p; a *= 0.5; } return v; }
float fbm3(vec2 p){ float v = 0.0; float a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = m * p; a *= 0.5; } return v; }
float starLayer(vec2 q, float scale, float thresh, float px){
  vec2 g = q * scale; vec2 id = floor(g); vec2 f = fract(g);
  float h = hash12(id);
  if (h < thresh) return 0.0;
  vec2 o = 0.2 + 0.6 * hash22(id + 3.1);
  float d = length(f - o) / scale;
  float b = pow(hash12(id + 9.7), 4.0);
  float tw = 0.62 + 0.38 * sin(uTime * (1.1 + 2.4 * h) + h * 61.0);
  float size = px * (0.95 + 1.9 * b);
  return (1.0 - smoothstep(size * 0.2, size, d)) * (0.28 + 1.25 * b) * tw;
}
vec3 grade(vec3 c){
  // Rolls highlights off above 0.8 without ever reversing their order.
  const float k = 0.8;
  vec3 over = max(c - k, 0.0);
  vec3 comp = k + (1.0 - k) * (1.0 - exp(-over / (1.0 - k)));
  return mix(c, comp, step(k, c));
}
`;

const FRAG_SEA =
  GLSL_COMMON +
  `
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uZen;
uniform vec3 uHor;
uniform vec3 uGlow;
uniform vec3 uSea;
uniform vec3 uCLit;
uniform vec3 uCDark;
uniform float uStars;
uniform float uSunI;
uniform float uGlowAmt;
uniform float uMoonI;
const float HY = 0.40;
const float FL = 1.25;

vec3 skyBase(vec3 rd){
  float e = max(rd.y, 0.0);
  vec3 c = mix(uHor, uZen, pow(smoothstep(0.0, 0.45, e), 0.55));
  float cs = max(dot(rd, uSunDir), 0.0);
  vec2 hz = normalize(rd.xz + vec2(1e-5));
  vec2 sz = normalize(uSunDir.xz + vec2(1e-5));
  float az = max(dot(hz, sz), 0.0);
  c += uGlow * uGlowAmt * (pow(cs, 5.0) * 0.28 + pow(cs, 48.0) * 0.50 + exp(-e * 12.0) * pow(az, 6.0) * 0.50);
  float cm = max(dot(rd, uMoonDir), 0.0);
  c += vec3(0.62, 0.68, 0.95) * uMoonI * (pow(cm, 6.0) * 0.05 + pow(cm, 90.0) * 0.22 + pow(cm, 900.0) * 0.35);
  return c;
}

vec3 sky(vec3 rd, float hq){
  vec3 c = skyBase(rd);
  float e = max(rd.y, 0.0);
  float pxd = 1.0 / (uRes.y * FL);
  if (uStars > 0.001 && hq > 0.5) {
    vec2 q = rd.xy / max(rd.z, 0.2);
    float a = uTime * 0.004;
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (q - vec2(-0.6, 1.4));
    float s = starLayer(q, 70.0, 0.82, pxd) + starLayer(q + 3.7, 150.0, 0.88, pxd) * 0.6;
    c += vec3(0.92, 0.94, 1.0) * s * uStars * smoothstep(0.0, 0.12, e);
  }
  // sun
  float dS = length(rd - uSunDir);
  vec3 sunCol = mix(mix(uGlow, vec3(1.0, 0.70, 0.42), 0.4) * 1.35, vec3(1.0, 0.98, 0.93) * 1.5, smoothstep(0.02, 0.22, uSunDir.y));
  c += sunCol * uSunI * (1.0 - smoothstep(0.023 - pxd * 1.5, 0.023 + pxd * 1.5, dS));
  c += sunCol * uSunI * exp(-dS * 38.0) * 0.32;
  // clouds on a plane above the sea, lit from the sun's side; thinner at night
  float cloudCov = 0.0;
  if (rd.y > 0.0) {
    float t = 1.0 / (rd.y + 0.015);
    vec2 cp = vec2(rd.x, rd.z) * t * 0.32 + vec2(uTime * 0.010, uTime * 0.003);
    float dn = hq > 0.5 ? fbm5(cp) : fbm3(cp);
    float cov = smoothstep(0.52, 0.80, dn);
    if (cov > 0.001) {
      vec2 sd = normalize(uSunDir.xz + vec2(1e-4));
      float dn2 = hq > 0.5 ? fbm5(cp + sd * 0.10) : fbm3(cp + sd * 0.10);
      float lit = clamp(0.55 + (dn - dn2) * 4.0, 0.0, 1.0);
      vec3 cc = mix(uCDark, uCLit, lit);
      float cs = max(dot(rd, uSunDir), 0.0);
      cc += uGlow * uGlowAmt * pow(cs, 8.0) * 0.5;
      cc += vec3(0.55, 0.60, 0.85) * uMoonI * pow(max(dot(rd, uMoonDir), 0.0), 30.0) * 0.35;
      float fade = smoothstep(0.0, 0.04, rd.y);
      cloudCov = cov * fade * mix(0.95, 0.6, uStars);
      c = mix(c, cc, cloudCov);
    }
  }
  // moon, drawn over thin night cloud
  float dM = length(rd - uMoonDir);
  float md = 1.0 - smoothstep(0.016 - pxd * 1.5, 0.016 + pxd * 1.5, dM);
  if (md > 0.0) {
    vec2 ml = (rd.xy - uMoonDir.xy) / 0.016;
    float mar = fbm3(ml * 1.8 + 2.0);
    vec3 moonC = vec3(0.97, 0.96, 0.92) * (0.80 + 0.20 * smoothstep(0.3, 0.7, mar)) * (1.0 - 0.18 * dot(ml, ml));
    c = mix(c, moonC * 1.12, md * uMoonI * (1.0 - cloudCov * 0.3));
  }
  return c;
}

void waves(vec2 p, float dist, out float h, out vec2 g){
  h = 0.0; g = vec2(0.0);
  float w = 1.0; float fr = 1.0; float sp = 1.6; float it = 0.0; float tw = 0.0;
  for (int i = 0; i < 10; i++) {
    vec2 d = vec2(sin(it), cos(it));
    float x = dot(d, p) * fr + uTime * sp;
    float wv = exp(sin(x) - 1.0);
    float att = exp(-dist * fr * 0.012);
    h += wv * w * att;
    g += d * (wv * cos(x)) * w * fr * att;
    tw += w;
    it += 1232.399963;
    w *= 0.80; fr *= 1.20; sp *= 1.07;
  }
  h /= tw; g /= tw;
}

vec3 sea(vec3 rd){
  float t = 1.0 / max(-rd.y, 0.004);
  vec2 P = rd.xz * t;
  float h; vec2 g;
  waves(P * 1.6, t, h, g);
  vec3 n = normalize(vec3(-g.x * 0.55, 1.0, -g.y * 0.55));
  vec3 rr = reflect(rd, n);
  rr.y = abs(rr.y) + 0.002;
  rr = normalize(rr);
  vec3 refl = sky(rr, 0.0);
  float fres = 0.03 + 0.97 * pow(1.0 - clamp(dot(-rd, n), 0.0, 1.0), 5.0);
  vec3 water = uSea * (0.72 + 0.6 * h);
  water += uGlow * uGlowAmt * 0.06 * h;
  vec3 c = mix(water, refl, fres);
  float sd = max(dot(rr, uSunDir), 0.0);
  float sunUp = smoothstep(-0.012, 0.02, uSunDir.y);
  vec3 sunCol = mix(uGlow * 1.2, vec3(1.0, 0.97, 0.9), smoothstep(0.02, 0.25, uSunDir.y));
  c += sunCol * uSunI * sunUp * (pow(sd, 1400.0) * 9.0 + pow(sd, 90.0) * 0.30);
  float mdd = max(dot(rr, uMoonDir), 0.0);
  float moonUp = smoothstep(-0.012, 0.02, uMoonDir.y);
  c += vec3(0.85, 0.90, 1.0) * uMoonI * moonUp * (pow(mdd, 900.0) * 3.2 + pow(mdd, 60.0) * 0.08);
  float fog = 1.0 - exp(-t * 0.035);
  vec3 hz = skyBase(normalize(vec3(rd.x, 0.0, rd.z)));
  return mix(c, hz, fog * 0.92);
}

void main(){
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec3 rd = normalize(vec3((uv.x - 0.5) * aspect, uv.y - HY, FL));
  vec3 col = uv.y >= HY ? sky(rd, 1.0) : sea(rd);
  vec2 vq = uv - 0.5;
  col *= 1.0 - dot(vq * vec2(0.75, 0.9), vq * vec2(0.75, 0.9)) * 0.45;
  col = grade(col);
  col += (hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 91.0) - 0.5) * (1.8 / 255.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

const ICONS = {
  wifi: `<svg viewBox="0 0 16 12"><path d="M8 11.4 5.6 8.9a3.4 3.4 0 0 1 4.8 0z" fill="#fff"/><path d="M3.4 6.7a6.6 6.6 0 0 1 9.2 0l-1.3 1.3a4.8 4.8 0 0 0-6.6 0z" fill="#fff"/><path d="M1.1 4.4a9.9 9.9 0 0 1 13.8 0l-1.3 1.3a8.1 8.1 0 0 0-11.2 0z" fill="#fff"/></svg>`,
  battery: `<svg viewBox="0 0 27 12"><rect x="0.6" y="0.6" width="22.8" height="10.8" rx="3" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/><rect x="2.4" y="2.4" width="15.6" height="7.2" rx="1.6" fill="#fff"/><path d="M25 4v4a2 2 0 0 0 0-4z" fill="rgba(255,255,255,.45)"/></svg>`,
};

type Rgb = [number, number, number];

interface Palette {
  zen: Rgb;
  hor: Rgb;
  glow: Rgb;
  sea: Rgb;
  cLit: Rgb;
  cDark: Rgb;
  stars: number;
  sunI: number;
  glowAmt: number;
  moonI: number;
}

interface PaletteKey extends Palette {
  hour: number;
}

type KeyRow = [number, string, string, string, string, string, string, number, number, number, number];

// Time-of-day palette: hour, zenith, horizon, sun glow, sea, cloud lit, cloud shade, stars, sun, glow, moon.
const KEYS: KeyRow[] = [
  [0.0, "#04071a", "#141a36", "#2b3566", "#030714", "#2a3150", "#0a0e1f", 1.0, 0.0, 0.0, 1.0],
  [4.4, "#070b24", "#22244a", "#3e3a70", "#050a1a", "#33355e", "#0f1126", 0.85, 0.0, 0.2, 0.85],
  [5.4, "#141a46", "#7a4f86", "#f08a80", "#0e1536", "#b0708e", "#2a234a", 0.35, 0.0, 0.6, 0.4],
  [6.3, "#2f4b8c", "#ff9a80", "#ffac86", "#21325e", "#ffc0ac", "#7a6290", 0.0, 0.8, 0.8, 0.0],
  [7.2, "#3768b8", "#f8cdb4", "#ffdcbc", "#1c4680", "#fff0e6", "#a3a6c6", 0.0, 1.0, 0.6, 0.0],
  [8.0, "#3a78cc", "#bfdcf2", "#fff0d2", "#1b4f88", "#ffffff", "#a2b6d2", 0.0, 1.0, 0.55, 0.0],
  [12.0, "#1f62c4", "#a6d2f4", "#fffbe8", "#0f467f", "#ffffff", "#aec0d8", 0.0, 1.1, 0.45, 0.0],
  [16.0, "#2a5eb2", "#c8d9e8", "#ffe6b8", "#13457a", "#fff6e6", "#9aa9c6", 0.0, 1.05, 0.6, 0.0],
  [17.4, "#33529c", "#f8c582", "#ffb860", "#1a3a6a", "#ffd290", "#6d5c80", 0.0, 1.0, 0.95, 0.0],
  [18.1, "#2a3a7c", "#ff7c48", "#ff6a2e", "#1c2552", "#ff8c5c", "#5a3a6c", 0.0, 0.9, 1.25, 0.0],
  [18.8, "#1d2260", "#d24f7e", "#e8527c", "#131940", "#ea6c9c", "#3a2654", 0.15, 0.0, 0.9, 0.2],
  [19.7, "#0e1540", "#3a3e7c", "#5a4c8e", "#0a0f2c", "#4a4a80", "#161a36", 0.6, 0.0, 0.3, 0.6],
  [21.0, "#04071a", "#141a36", "#2b3566", "#030714", "#2a3150", "#0a0e1f", 1.0, 0.0, 0.0, 1.0],
  [24.0, "#04071a", "#141a36", "#2b3566", "#030714", "#2a3150", "#0a0e1f", 1.0, 0.0, 0.0, 1.0],
];

const hex = (h: string): Rgb => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];

const KEYS_RGB: PaletteKey[] = KEYS.map(([hour, zen, hor, glow, sea, cLit, cDark, stars, sunI, glowAmt, moonI]) => ({
  hour,
  zen: hex(zen),
  hor: hex(hor),
  glow: hex(glow),
  sea: hex(sea),
  cLit: hex(cLit),
  cDark: hex(cDark),
  stars,
  sunI,
  glowAmt,
  moonI,
}));

// Midday's sky and sea: the colours the sky and sea are tinted from.
const NOON = KEYS_RGB.find((k) => k.hour === 12)!;

const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * A colour moved by the step that takes `from` to `to`. Darker hours move less, so the night stays dark;
 * `amount` below 1 moves it only part of the way.
 */
function shift(c: Rgb, from: Rgb, to: Rgb, amount = 1): Rgb {
  const k = amount * Math.min(1, luma(c) / luma(from));
  return [kitClamp(c[0] + (to[0] - from[0]) * k), kitClamp(c[1] + (to[1] - from[1]) * k), kitClamp(c[2] + (to[2] - from[2]) * k)];
}

/** The day's palette with its sky and sea tinted to these midday colours. The horizon moves half as far, so sunsets stay warm. */
function tintKeys(sky: string, sea: string): PaletteKey[] {
  const zen = kitGl(sky);
  const water = kitGl(sea);
  return KEYS_RGB.map((k) => ({
    ...k,
    zen: shift(k.zen, NOON.zen, zen),
    hor: shift(k.hor, NOON.zen, zen, 0.5),
    sea: shift(k.sea, NOON.sea, water),
  }));
}

function paletteAt(keys: PaletteKey[], hour: number): Palette {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].hour <= h) i++;
  const a = keys[i];
  const b = keys[i + 1];
  let t = (h - a.hour) / (b.hour - a.hour);
  t = t * t * (3 - 2 * t);
  const mixN = (x: number, y: number) => x + (y - x) * t;
  const mixC = (x: Rgb, y: Rgb): Rgb => [mixN(x[0], y[0]), mixN(x[1], y[1]), mixN(x[2], y[2])];
  return {
    zen: mixC(a.zen, b.zen),
    hor: mixC(a.hor, b.hor),
    glow: mixC(a.glow, b.glow),
    sea: mixC(a.sea, b.sea),
    cLit: mixC(a.cLit, b.cLit),
    cDark: mixC(a.cDark, b.cDark),
    stars: mixN(a.stars, b.stars),
    sunI: mixN(a.sunI, b.sunI),
    glowAmt: mixN(a.glowAmt, b.glowAmt),
    moonI: mixN(a.moonI, b.moonI),
  };
}

const dirOf = (az: number, el: number): Rgb => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
function sunDir(h: number): Rgb {
  const a = ((h - 6.0) / 12.4) * Math.PI;
  return dirOf(-0.48 * Math.cos(a), 0.28 * Math.sin(a));
}
function moonDir(h: number): Rgb {
  const mh = (((h - 18.6) % 24) + 24) % 24;
  if (mh > 11) return dirOf(0, -0.3);
  const a = (mh / 11) * Math.PI;
  return dirOf(-0.45 * Math.cos(a), 0.3 * Math.sin(a));
}
const realHour = () => {
  const n = new Date();
  return n.getHours() + n.getMinutes() / 60 + n.getSeconds() / 3600;
};
const fmt = (h: number) => {
  const m = Math.floor((((h % 24) + 24) % 24) * 60 + 1e-6) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const cssRgb = (c: Rgb) => `rgb(${c.map((v) => Math.round(v * 255)).join(",")})`;

function tideClock(kit: Kit, opts: { colors: TideClockColors }): KitApi {
  const C = opts.colors;
  const keys = tintKeys(C.sky, C.sea);
  kit.css("tide-clock-fonts", FONTS);
  kit.css("tide-clock", CSS);

  const root = kit.el("div", "tide-clock-stage");
  root.style.setProperty(
    "--tc-backdrop",
    `radial-gradient(110% 80% at 50% 28%, ${C.backdrop} 0%, ${kitShade(C.backdrop, -0.41)} 60%, ${kitShade(C.backdrop, -0.63)} 100%)`
  );
  const wrap = kit.el("div", "tide-clock-wrap", root);
  // The metal: its highlights and shadows are all the frame colour, lighter or darker.
  const f = C.frame;
  wrap.style.setProperty(
    "--tc-frame",
    `linear-gradient(160deg, ${kitShade(f, 0.36)} 0%, ${kitShade(f, -0.255)} 38%, ${f} 68%, ${kitShade(f, -0.385)} 100%)`
  );
  wrap.style.setProperty(
    "--tc-neck",
    `linear-gradient(90deg, ${kitShade(f, -0.445)} 0%, ${f} 28%, ${kitShade(f, 0.545)} 50%, ${kitShade(f, -0.08)} 72%, ${kitShade(f, -0.47)} 100%)`
  );
  wrap.style.setProperty("--tc-base", `linear-gradient(${kitShade(f, 0.44)}, ${kitShade(f, -0.305)})`);
  const dayLabel = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
  const dock = [
    ["#8b5cf6", "#3b82f6", "✦"],
    ["#38bdf8", "#2563eb", ""],
    ["#34d399", "#0d9488", ""],
    ["#fbbf24", "#f97316", ""],
    ["#fb7185", "#c026d3", ""],
    ["#e5e7eb", "#9ca3af", ""],
    ["#475569", "#0f172a", ""],
  ]
    .map(([a, b, g]) => `<i style="background:linear-gradient(160deg,${a},${b})">${g}</i>`)
    .join("");
  wrap.innerHTML = `
    <div class="tide-clock-monitor">
      <div class="tide-clock-bezel">
        <div class="tide-clock-screen">
          <div class="tide-clock-menubar">
            <div class="l"><b>✦</b><b>kinetix</b><span>File</span><span>Edit</span><span>View</span><span>Window</span></div>
            <div class="r">${ICONS.wifi}${ICONS.battery}<span class="clock">${dayLabel}&nbsp;&nbsp;<span class="t">00:00</span></span></div>
          </div>
          <div class="tide-clock-dock">${dock}</div>
          <div class="tide-clock-glare"></div>
        </div>
      </div>
    </div>
    <div class="tide-clock-neck"></div>
    <div class="tide-clock-base"></div>
    <div class="tide-clock-controls">
      <span class="tide-clock-time">00:00</span>
      <input class="tide-clock-range" type="range" min="0" max="1439" step="1" value="720" aria-label="Time of day" />
      <button class="tide-clock-follow" type="button" aria-pressed="true"><span class="dot"></span><span class="long">Follow my clock</span><span class="short">My clock</span></button>
    </div>`;
  const screen = wrap.querySelector<HTMLElement>(".tide-clock-screen")!;
  const range = wrap.querySelector<HTMLInputElement>(".tide-clock-range")!;
  const timeEl = wrap.querySelector<HTMLElement>(".tide-clock-time")!;
  const barClock = wrap.querySelector<HTMLElement>(".tide-clock-menubar .t")!;
  const followBtn = wrap.querySelector<HTMLButtonElement>(".tide-clock-follow")!;

  // Track gradient: the sky colour at each hour.
  const stops: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const p = paletteAt(keys, i);
    const c: Rgb = [p.hor[0] * 0.6 + p.zen[0] * 0.4, p.hor[1] * 0.6 + p.zen[1] * 0.4, p.hor[2] * 0.6 + p.zen[2] * 0.4];
    stops.push(`${cssRgb(c)} ${((i / 24) * 100).toFixed(2)}%`);
  }
  wrap.style.setProperty("--tc-grad", `linear-gradient(90deg, ${stops.join(", ")})`);

  // Size the monitor to the space it has, leaving room for its stand and the controls underneath.
  const layout = () => {
    const r = kit.stage.getBoundingClientRect();
    const neck = r.height < 400 ? 24 : 34;
    const gap = 14;
    const availH = r.height - 22 - 16 - 46 - gap - neck - 7 - 20;
    let sw = Math.min(r.width - 40 - 20, availH * 1.6);
    sw = Math.max(180, sw);
    const sh = sw / 1.6;
    const s = wrap.style;
    s.setProperty("--sw", `${sw}px`);
    s.setProperty("--sh", `${sh}px`);
    s.setProperty("--neck", `${neck}px`);
    s.setProperty("--gap", `${gap}px`);
    s.setProperty("--mb", `${Math.max(13, sh * 0.052)}px`);
    s.setProperty("--mbf", `${kitClamp(sw * 0.0165, 7, 11)}px`);
    s.setProperty("--di", `${kitClamp(sw * 0.05, 14, 30)}px`);
    wrap.classList.toggle("tide-clock-narrow", sw < 380);
  };
  layout();

  let view: KitViewGL;
  try {
    view = kit.canvasGL({ parent: screen });
  } catch {
    kit.el("div", "tide-clock-nogl", screen).textContent = "WebGL isn't available here.";
    return {};
  }
  const gl = view.gl;
  const prog = kit.quad(gl, FRAG_SEA);

  // The runtime sizes the canvas to the whole box; the wallpaper fills only the monitor's screen.
  view.onResize((v) => {
    layout();
    const r = screen.getBoundingClientRect();
    v.w = Math.max(1, r.width);
    v.h = Math.max(1, r.height);
    v.canvas.width = Math.max(1, Math.round(v.w * v.dpr));
    v.canvas.height = Math.max(1, Math.round(v.h * v.dpr));
    gl.viewport(0, 0, v.canvas.width, v.canvas.height);
  });

  let follow = true;
  let cur = realHour();
  let target = cur;
  let dragging = false;
  let lastInput = -1e9;
  let shown = "";

  const setFollow = (on: boolean) => {
    follow = on;
    followBtn.setAttribute("aria-pressed", String(on));
  };
  kit.on(range, "pointerdown", () => (dragging = true));
  kit.on(window, "pointerup", () => (dragging = false));
  kit.on(window, "pointercancel", () => (dragging = false));
  kit.on(range, "input", () => {
    setFollow(false);
    target = Number(range.value) / 60;
    lastInput = performance.now();
  });
  kit.on(followBtn, "click", () => setFollow(!follow));

  return {
    frame(t, dt) {
      const now = performance.now();
      const active = dragging || now - lastInput < 350;
      if (follow && !active) target = realHour();
      const diff = ((((target - cur) % 24) + 36) % 24) - 12;
      const rate = active ? 14 : 3.2;
      cur = (cur + diff * (1 - Math.exp(-rate * dt)) + 24) % 24;
      if (Math.abs(diff) < 1e-4) cur = target;

      if (!active) {
        const v = String(Math.round(cur * 60) % 1440);
        if (range.value !== v) range.value = v;
      }
      const label = fmt(cur);
      if (label !== shown) {
        shown = label;
        timeEl.textContent = label;
        barClock.textContent = label;
      }

      const p = paletteAt(keys, cur);
      gl.useProgram(prog.program);
      gl.uniform2f(prog.u("uRes"), view.canvas.width, view.canvas.height);
      gl.uniform1f(prog.u("uTime"), t);
      gl.uniform3fv(prog.u("uSunDir"), sunDir(cur));
      gl.uniform3fv(prog.u("uMoonDir"), moonDir(cur));
      gl.uniform3fv(prog.u("uZen"), p.zen);
      gl.uniform3fv(prog.u("uHor"), p.hor);
      gl.uniform3fv(prog.u("uGlow"), p.glow);
      gl.uniform3fv(prog.u("uSea"), p.sea);
      gl.uniform3fv(prog.u("uCLit"), p.cLit);
      gl.uniform3fv(prog.u("uCDark"), p.cDark);
      gl.uniform1f(prog.u("uStars"), p.stars);
      gl.uniform1f(prog.u("uSunI"), p.sunI);
      gl.uniform1f(prog.u("uGlowAmt"), p.glowAmt);
      gl.uniform1f(prog.u("uMoonI"), p.moonI);
      prog.draw();
    },
  };
}

export default TideClock;
