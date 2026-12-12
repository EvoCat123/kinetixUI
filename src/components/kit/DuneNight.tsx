"use client";

/**
 * DuneNight — A live phone lock screen: moonlit dunes and turning stars, the clock behind the dune crest.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#wallpapers
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitGl, kitHex, kitMix, kitMount, kitRgb, kitShade, kitSmooth, type Kit, type KitApi, type KitViewGL } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const duneNightColors = {
  /** The room behind the phone. */
  backdrop: "#110f19",
  /** The night sky, high up; the shadowed sides of the dunes take it too. */
  sky: "#0c0f26",
  /** The glow low in the sky, which also hazes the far dunes and tints the moon's halo. */
  horizon: "#302d55",
  /** The moonlit sand. */
  sand: "#c4ab9c",
};
export type DuneNightColors = typeof duneNightColors;

export interface DuneNightProps {
  /** Change any of its colours; the rest keep their defaults (see duneNightColors). */
  colors?: Partial<DuneNightColors>;
  className?: string;
  style?: CSSProperties;
}

export function DuneNight({ colors, className, style }: DuneNightProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...duneNightColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as DuneNightColors;
    return kitMount(el, (kit) => duneNight(kit, c));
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

const FONTS = "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@500;600&display=swap');";

const CSS = `
.dune-night-stage, .dune-night-stage *, .dune-night-stage *::before, .dune-night-stage *::after { box-sizing: border-box; }
.dune-night-stage { position: absolute; inset: 0; cursor: grab; -webkit-font-smoothing: antialiased;
  background: radial-gradient(120% 90% at 50% 18%, var(--dn-hi) 0%, var(--dn-bg) 55%, var(--dn-lo) 100%); }
.dune-night-stage.dune-night-dragging { cursor: grabbing; }
.dune-night-scene { position: absolute; inset: 0; display: grid; place-items: center; }
.dune-night-halo { position: absolute; left: 50%; top: 47%; width: calc(var(--pw) * 2.4); height: calc(var(--ph) * 1.05);
  transform: translate(-50%, -50%); pointer-events: none; filter: blur(14px);
  background: radial-gradient(closest-side, rgba(var(--dn-halo), 0.22), rgba(var(--dn-halo), 0.07) 55%, transparent); }
.dune-night-floor { position: absolute; left: 50%; top: calc(50% + var(--ph) / 2 - 6px); width: calc(var(--pw) * 1.05); height: 22px;
  transform: translateX(-50%); pointer-events: none; filter: blur(6px);
  background: radial-gradient(closest-side, rgba(0, 0, 0, 0.65), transparent); }
.dune-night-device { position: relative; width: var(--pw); height: var(--ph); border-radius: var(--pr); padding: 3px;
  background: linear-gradient(140deg, #a3a5ab 0%, #eceef1 13%, #85878d 30%, #5d5f65 50%, #cfd0d4 72%, #7e8086 100%);
  box-shadow: 0 34px 60px -22px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(0, 0, 0, 0.55), inset 0 0 1px rgba(255, 255, 255, 0.7); }
.dune-night-side { position: absolute; width: 3px; border-radius: 2px; background: linear-gradient(90deg, #6a6c72, #d2d3d7, #74767c); }
.dune-night-bezel { width: 100%; height: 100%; border-radius: calc(var(--pr) - 3px); background: #030304; padding: 5px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }
.dune-night-screen { position: relative; width: 100%; height: 100%; border-radius: calc(var(--pr) - 8px); overflow: hidden;
  background: #06071a; isolation: isolate; }
.dune-night-screen > :not(canvas) { position: absolute; z-index: 2; pointer-events: none; }
.dune-night-island { left: 50%; top: calc(var(--sw) * 0.035); width: calc(var(--sw) * 0.32); height: calc(var(--sw) * 0.092);
  transform: translateX(-50%); border-radius: 999px; background: #000; box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.04); }
.dune-night-island::after { content: ""; position: absolute; right: 18%; top: 50%; width: calc(var(--sw) * 0.034); height: calc(var(--sw) * 0.034);
  transform: translateY(-50%); border-radius: 50%; background: radial-gradient(circle at 35% 35%, #2a3150, #0a0b12 70%); }
.dune-night-status { left: 0; right: 0; top: calc(var(--sw) * 0.052); height: calc(var(--sw) * 0.06); display: flex; align-items: center;
  justify-content: space-between; padding: 0 calc(var(--sw) * 0.085) 0 calc(var(--sw) * 0.1); color: #fff;
  font: 600 calc(var(--sw) * 0.05) / 1 Inter, system-ui, sans-serif; letter-spacing: -0.01em; }
.dune-night-status .r { display: flex; align-items: center; gap: calc(var(--sw) * 0.018); }
.dune-night-status svg { height: calc(var(--sw) * 0.046); width: auto; display: block; }
.dune-night-quick { left: calc(var(--sw) * 0.11); right: calc(var(--sw) * 0.11); bottom: calc(var(--sh) * 0.052); display: flex; justify-content: space-between; }
.dune-night-quick span { width: calc(var(--sw) * 0.158); height: calc(var(--sw) * 0.158); border-radius: 50%; display: grid; place-items: center;
  background: rgba(18, 18, 36, 0.38); box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(10px) saturate(1.4); -webkit-backdrop-filter: blur(10px) saturate(1.4); }
.dune-night-quick svg { width: 46%; height: 46%; display: block; }
.dune-night-homebar { left: 50%; bottom: calc(var(--sh) * 0.012); width: calc(var(--sw) * 0.36); height: max(3px, calc(var(--sw) * 0.014));
  transform: translateX(-50%); border-radius: 99px; background: rgba(255, 255, 255, 0.92); }
.dune-night-nogl { position: absolute; inset: 0; display: grid; place-items: center; color: #a1a1aa; font: 500 12px Inter, system-ui, sans-serif; }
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

const FRAG_DUNES =
  GLSL_COMMON +
  `
uniform float uMoonX;
uniform sampler2D uClock;
uniform vec3 uSky, uHor, uSand, uHalo;

const float XP = 0.62;
float frontS(float x){
  const float yp = 0.655; const float yl = 0.468; const float yr = 0.43;
  float s;
  if (x < XP) { float u = clamp(x / XP, 0.0, 1.0); s = yl + (yp - yl) * mix(u, u * u, 0.32); }
  else { float v = clamp((x - XP) / (1.0 - XP), 0.0, 1.6); s = yp - (yp - yr) * pow(v, 0.78); }
  s += 0.010 * sin(x * 7.0 + 0.4) * (1.0 - smoothstep(0.25, 0.55, x));
  return s;
}

float backS(float x, float base, float amp, float freq, float off){
  float t = x * freq + off;
  float c = floor(t); float f = fract(t);
  float pk = 0.60 + 0.2 * (hash11(c * 7.13 + off) - 0.5);
  float a = amp * (0.6 + 0.8 * hash11(c * 3.71 + off * 1.3));
  float p = f < pk ? 1.0 - pow(1.0 - f / pk, 1.7) : 1.0 - pow((f - pk) / (1.0 - pk), 0.85);
  p = p * p * (3.0 - 2.0 * p) * 0.35 + p * 0.65;
  return base + a * p + 0.010 * sin(x * 3.3 + off * 2.0);
}

vec3 skyCol(vec2 p, vec2 uv, vec2 mp, float aspect, float px){
  float y = uv.y;
  vec3 zen = uSky * 0.35;
  vec3 mid = uSky;
  vec3 hor = uHor;
  vec3 c = mix(hor, mid, smoothstep(0.42, 0.68, y));
  c = mix(c, zen, smoothstep(0.64, 1.0, y));
  c += uHor * 0.5 * exp(-abs(p.x - mp.x) * 2.5) * (1.0 - smoothstep(0.40, 0.70, y));
  // milky band
  vec2 a = vec2(-0.05, 0.50); vec2 b = vec2(aspect + 0.05, 1.06);
  vec2 ba = b - a;
  float tt = clamp(dot(p - a, ba) / dot(ba, ba), 0.0, 1.0);
  float dl = length(p - a - ba * tt);
  float band = exp(-dl * dl / 0.0045);
  float dust = fbm5(p * 9.0 + 2.0);
  float lanes = smoothstep(0.50, 0.72, fbm3(p * 16.0 - 5.0));
  c += uHor * 1.1 * band * (0.30 + 0.70 * dust) * (1.0 - 0.7 * lanes) * 0.62;
  // stars turning slowly around a pole above the screen
  vec2 pole = vec2(aspect * 0.2, 1.4);
  float ang = uTime * 0.008;
  vec2 q = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * (p - pole);
  float st = starLayer(q, 55.0, 0.80, px) + starLayer(q + 7.3, 110.0, 0.83, px) * 0.75
           + starLayer(q + 2.1, 210.0, 0.86, px) * band * 1.6;
  float tint = hash12(floor(q * 55.0));
  vec3 sc = mix(vec3(0.74, 0.82, 1.0), vec3(1.0, 0.88, 0.76), tint);
  c += sc * st * smoothstep(0.50, 0.70, y);
  // moon
  float dm = length(p - mp);
  c += uHalo * (exp(-dm * 6.0) * 0.20 + exp(-dm * 22.0) * 0.32);
  float r = 0.021;
  float disk = 1.0 - smoothstep(r - px * 1.2, r + px * 1.2, dm);
  vec2 lp = (p - mp) / r;
  float maria = fbm5(lp * 1.6 + 4.0);
  vec3 mc = vec3(1.0, 0.975, 0.92) * (0.80 + 0.20 * smoothstep(0.38, 0.62, maria)) * (1.0 - 0.22 * dot(lp, lp));
  return mix(c, mc, disk);
}

vec3 sandShade(vec2 p, float y, float s, float slope, vec3 L, float rip, float glint){
  float d = max(s - y, 0.0);
  vec3 n = normalize(vec3(-clamp(slope, -5.0, 5.0) * 0.42, 0.30 + 0.45 * exp(-d * 30.0), 1.0));
  float dif = clamp(dot(n, L), 0.0, 1.0);
  dif = smoothstep(0.06, 0.92, dif);
  vec3 lit = uSand;
  vec3 shd = mix(uSky, uHor, 0.06); // the shadow side is lit by the sky
  vec3 c = mix(shd, lit, dif);
  c += uSky * 0.36;
  if (rip > 0.001) {
    // wind ripples run along the slope's contours, finer near the crest, broken up by noise
    float fq = mix(720.0, 380.0, clamp(d * 1.6, 0.0, 1.0));
    float warp = fbm3(p * vec2(5.0, 12.0));
    float ph = (d + 0.018 * warp + 0.05 * p.x) * fq;
    float r = sin(ph) + 0.35 * sin(2.0 * ph + 1.3);
    float patchy = smoothstep(0.30, 0.68, fbm3(p * 6.0 + 11.0));
    c *= 1.0 + rip * r * patchy * (0.2 + 0.8 * dif) * 0.055;
  }
  if (glint > 0.5) {
    vec2 gc = floor(gl_FragCoord.xy / 1.5);
    float gh = hash12(gc);
    float tw = pow(0.5 + 0.5 * sin(uTime * 2.3 + gh * 811.0), 14.0);
    c += vec3(0.95, 0.93, 1.0) * step(0.9968, gh) * tw * dif * 0.9;
  }
  return c;
}

vec3 backLayer(vec3 col, vec2 uv, vec2 p, float px, float aspect, vec3 L, float base, float amp, float freq, float off, float haze){
  float s = backS(uv.x, base, amp, freq, off);
  if (uv.y > s + 0.01) return col;
  float e = 0.003;
  float sl = (backS(uv.x + e, base, amp, freq, off) - backS(uv.x - e, base, amp, freq, off)) / (2.0 * e);
  float slv = sl / aspect;
  float dist = (s - uv.y) / px / sqrt(1.0 + slv * slv);
  float cov = clamp(dist + 0.5, 0.0, 1.0);
  float d = s - uv.y;
  float xs = uv.x + 0.38 * d;
  float sl2 = (backS(xs + e, base, amp, freq, off) - backS(xs - e, base, amp, freq, off)) / (2.0 * e);
  vec3 c = sandShade(p, uv.y, s, sl2 / aspect, L, 0.0, 0.0);
  c += mix(uHor, vec3(1.0), 0.15) * exp(-dist * 0.8) * 0.18;
  c = mix(c, uHor * 0.8, haze);
  return mix(col, c, cov);
}

void main(){
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float px = 1.0 / uRes.y;
  float mx = uMoonX;
  vec2 mUv = vec2(mx, 0.875 - 0.045 * pow(2.0 * mx - 1.0, 2.0));
  vec2 mp = vec2(mUv.x * aspect, mUv.y);
  vec3 L = normalize(vec3((mx - 0.5) * 2.6, 0.32, 0.30));

  vec3 col = skyCol(p, uv, mp, aspect, px);
  col = backLayer(col, uv, p, px, aspect, L, 0.548, 0.026, 1.9, 1.7, 0.64);
  col = backLayer(col, uv, p, px, aspect, L, 0.500, 0.038, 1.35, 4.2, 0.42);
  col = backLayer(col, uv, p, px, aspect, L, 0.440, 0.052, 1.0, 7.9, 0.22);

  // lock-screen clock sits between the far dunes and the front dune
  vec4 ck = texture2D(uClock, uv);
  col = col * (1.0 - ck.a) + ck.rgb;

  // front dune: one big crest sweeping up into the clock
  float e = 0.003;
  float s = frontS(uv.x);
  if (uv.y < s + 0.01) {
    float sl = (frontS(uv.x + e) - frontS(uv.x - e)) / (2.0 * e);
    float slv = sl / aspect;
    float dist = (s - uv.y) / px / sqrt(1.0 + slv * slv);
    float cov = clamp(dist + 0.5, 0.0, 1.0);
    float d = s - uv.y;
    // the knife-edge ridge falls steeply from the peak, then sweeps left toward the viewer
    float xs = uv.x + 0.20 * d + 1.05 * d * d + 0.012 * sin(d * 14.0);
    float sl2 = (frontS(xs + e) - frontS(xs - e)) / (2.0 * e);
    float windward = 1.0 - smoothstep(XP - 0.012, XP + 0.012, xs);
    vec3 c = sandShade(p, uv.y, s, sl2 / aspect, L, windward, 1.0);
    float ds = XP - xs;
    // the lit face falls off away from the ridge; the shadow face picks up bounce light lower down
    c *= mix(1.0, mix(0.70, 1.0, exp(-max(ds, 0.0) * 4.0)), windward);
    c *= mix(1.0, mix(0.80, 1.0, exp(-max(-ds, 0.0) * 3.0)), 1.0 - windward);
    c += uHor * 0.16 * smoothstep(0.0, 0.35, -ds) * (1.0 - windward);
    c += mix(uSand, uHalo, 0.5) * exp(-dist * 0.7) * 0.22;
    c *= mix(0.58, 1.0, smoothstep(0.0, 0.34, uv.y));
    col = mix(col, c, cov);
  }

  // sand blowing off the crest
  float sx = uv.x - XP;
  if (sx > -0.08 && sx < 0.42) {
    float cy = 0.672 - sx * 0.20;
    float wdt = 0.006 + max(sx, 0.0) * 0.11;
    float dy = (uv.y - cy) / wdt;
    float plume = exp(-dy * dy) * smoothstep(-0.08, 0.0, sx) * (1.0 - smoothstep(0.04, 0.40, sx));
    float n = fbm5(vec2(p.x * 16.0 - uTime * 1.05, p.y * 38.0 + uTime * 0.18));
    plume *= smoothstep(0.38, 0.82, n);
    col += mix(mix(uSand, uHalo, 0.5), vec3(1.0), 0.15) * plume * 0.30;
  }

  vec2 vq = uv - 0.5;
  col *= 1.0 - dot(vq * vec2(0.8, 0.55), vq * vec2(0.8, 0.55)) * 0.9;
  col = grade(col);
  col += (hash12(gl_FragCoord.xy + fract(uTime * 7.0) * 91.0) - 0.5) * (1.8 / 255.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

const ICONS = {
  signal: `<svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="0.8" fill="#fff"/><rect x="5" y="5.5" width="3" height="6.5" rx="0.8" fill="#fff"/><rect x="10" y="3" width="3" height="9" rx="0.8" fill="#fff"/><rect x="15" y="0" width="3" height="12" rx="0.8" fill="#fff"/></svg>`,
  wifi: `<svg viewBox="0 0 16 12"><path d="M8 11.4 5.6 8.9a3.4 3.4 0 0 1 4.8 0z" fill="#fff"/><path d="M3.4 6.7a6.6 6.6 0 0 1 9.2 0l-1.3 1.3a4.8 4.8 0 0 0-6.6 0z" fill="#fff"/><path d="M1.1 4.4a9.9 9.9 0 0 1 13.8 0l-1.3 1.3a8.1 8.1 0 0 0-11.2 0z" fill="#fff"/></svg>`,
  battery: `<svg viewBox="0 0 27 12"><rect x="0.6" y="0.6" width="22.8" height="10.8" rx="3" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/><rect x="2.4" y="2.4" width="15.6" height="7.2" rx="1.6" fill="#fff"/><path d="M25 4v4a2 2 0 0 0 0-4z" fill="rgba(255,255,255,.45)"/></svg>`,
  torch: `<svg viewBox="0 0 24 24"><path d="M7.5 2.5h9v3.2l-2.3 4v10.6a2.2 2.2 0 0 1-4.4 0V9.7L7.5 5.7z" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="13.6" r="1.2" fill="#fff"/></svg>`,
  camera: `<svg viewBox="0 0 24 24"><path d="M4 7.5h3.1l1.6-2.4h6.6l1.6 2.4H20a1.3 1.3 0 0 1 1.3 1.3v9.4a1.3 1.3 0 0 1-1.3 1.3H4a1.3 1.3 0 0 1-1.3-1.3V8.8A1.3 1.3 0 0 1 4 7.5z" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.4" fill="none" stroke="#fff" stroke-width="1.7"/></svg>`,
};

/** The front dune's peak height (0..1 from the bottom); must match frontS() in the shader. */
const PEAK_Y = 0.655;
const CLOCK_FONT = "Inter, system-ui, sans-serif";

const clockTime = (now: Date) => `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, "0")}`;

function duneNight(kit: Kit, colors: DuneNightColors): KitApi {
  kit.css("dune-night-fonts", FONTS);
  kit.css("dune-night", CSS);

  // The moon's halo and the glow the screen throws round the phone: the horizon's hue, brightened.
  const [hr, hg, hb] = kitRgb(colors.horizon);
  const hm = Math.max(hr, hg, hb, 1);
  const tone = (v: number) => kitHex((hr / hm) * v, (hg / hm) * v, (hb / hm) * v);
  const halo = kitMix(tone(194), "#c2c2c2", 0.28);

  const root = kit.el("div", "dune-night-stage");
  // The colours in the stylesheet are set here, on this phone's own stage (the stylesheet is shared).
  root.style.setProperty("--dn-hi", kitMix(colors.backdrop, colors.horizon, 0.35));
  root.style.setProperty("--dn-bg", colors.backdrop);
  root.style.setProperty("--dn-lo", kitShade(colors.backdrop, -0.42));
  root.style.setProperty("--dn-halo", kitRgb(tone(232)).join(", "));
  const scene = kit.el("div", "dune-night-scene", root);
  scene.innerHTML = `
    <div class="dune-night-halo"></div>
    <div class="dune-night-floor"></div>
    <div class="dune-night-device">
      <span class="dune-night-side" style="left:-2px;top:17%;height:5%"></span>
      <span class="dune-night-side" style="left:-2px;top:26%;height:8.5%"></span>
      <span class="dune-night-side" style="left:-2px;top:37%;height:8.5%"></span>
      <span class="dune-night-side" style="right:-2px;top:28%;height:12%"></span>
      <div class="dune-night-bezel">
        <div class="dune-night-screen">
          <div class="dune-night-island"></div>
          <div class="dune-night-status"><span>kinetix</span><span class="r">${ICONS.signal}${ICONS.wifi}${ICONS.battery}</span></div>
          <div class="dune-night-quick"><span>${ICONS.torch}</span><span>${ICONS.camera}</span></div>
          <div class="dune-night-homebar"></div>
        </div>
      </div>
    </div>`;
  const screen = scene.querySelector<HTMLElement>(".dune-night-screen")!;

  // Size the phone to the space it has: as tall as fits (at most 450px), narrower if the box is narrow.
  let screenW = 188;
  const layout = () => {
    const r = kit.stage.getBoundingClientRect();
    let ph = Math.min(r.height - 36, 450);
    let sh = ph - 16;
    let sw = sh * 0.4615;
    if (sw + 16 > r.width - 40) {
      sw = Math.max(120, r.width - 56);
      sh = sw / 0.4615;
      ph = sh + 16;
    }
    const pw = sw + 16;
    screenW = sw;
    const st = scene.style;
    st.setProperty("--pw", `${pw}px`);
    st.setProperty("--ph", `${ph}px`);
    st.setProperty("--pr", `${pw * 0.165}px`);
    st.setProperty("--sw", `${sw}px`);
    st.setProperty("--sh", `${sh}px`);
  };
  layout();

  let view: KitViewGL;
  try {
    view = kit.canvasGL({ parent: screen });
  } catch {
    kit.el("div", "dune-night-nogl", screen).textContent = "WebGL isn't available here.";
    return {};
  }
  const gl = view.gl;
  const prog = kit.quad(gl, FRAG_DUNES);
  const sky = kitGl(colors.sky);
  const hor = kitGl(colors.horizon);
  const sand = kitGl(colors.sand);
  const haloGl = kitGl(halo);

  // The clock and date are drawn into a texture so the front dune can cover part of the digits.
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const clockCanvas = document.createElement("canvas");
  let clockKey = "";
  let alive = true;

  const drawClock = () => {
    if (!alive) return;
    const W = view.canvas.width;
    const H = view.canvas.height;
    if (W < 2 || H < 2) return;
    clockCanvas.width = W;
    clockCanvas.height = H;
    const c = clockCanvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, W, H);
    const now = new Date();
    const timeStr = clockTime(now);
    const dateStr = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    let fs = Math.min(H * 0.165, W * 0.37);
    c.font = `600 ${fs}px ${CLOCK_FONT}`;
    if ("letterSpacing" in c) c.letterSpacing = `${-fs * 0.035}px`;
    const tw = c.measureText(timeStr).width;
    if (tw > W * 0.8) {
      fs *= (W * 0.8) / tw;
      c.font = `600 ${fs}px ${CLOCK_FONT}`;
      if ("letterSpacing" in c) c.letterSpacing = `${-fs * 0.035}px`;
    }
    const capH = (fs * 0.727) / H;
    const base = PEAK_Y - capH * 0.34; // the dune crest covers about a third of the digits
    c.shadowColor = kitAlpha(kitShade(colors.sky, -0.3), 0.28);
    c.shadowBlur = fs * 0.08;
    c.fillStyle = "rgba(246, 243, 255, 0.95)";
    c.fillText(timeStr, W / 2, H * (1 - base));
    const ds = fs * 0.175;
    c.font = `600 ${ds}px ${CLOCK_FONT}`;
    if ("letterSpacing" in c) c.letterSpacing = "0px";
    c.fillStyle = "rgba(238, 236, 255, 0.86)";
    c.fillText(dateStr, W / 2, H * (1 - (base + capH + 0.03)));
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, clockCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    clockKey = `${timeStr}|${W}x${H}`;
  };

  // The runtime sizes the canvas to the whole box; the wallpaper fills only the phone's screen.
  view.onResize((v) => {
    layout();
    const r = screen.getBoundingClientRect();
    v.w = Math.max(1, r.width);
    v.h = Math.max(1, r.height);
    v.canvas.width = Math.max(1, Math.round(v.w * v.dpr));
    v.canvas.height = Math.max(1, Math.round(v.h * v.dpr));
    gl.viewport(0, 0, v.canvas.width, v.canvas.height);
    drawClock();
  });

  // Redraw the clock once Inter has loaded (it may still be on its way when the clock is first drawn).
  if (document.fonts) {
    document.fonts.load(`600 120px ${CLOCK_FONT}`).then(drawClock, () => {});
    kit.on(document.fonts, "loadingdone", drawClock);
  }

  // Drag sideways to move the moon.
  let moonX = 0.27;
  let target = 0.27;
  let dragging = false;
  let lastX = 0;
  kit.on<PointerEvent>(root, "pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    root.classList.add("dune-night-dragging");
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
      // capture isn't available for this pointer
    }
  });
  kit.on<PointerEvent>(root, "pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    target = kitClamp(target + dx / (screenW * 0.95), 0.08, 0.92);
  });
  const end = () => {
    dragging = false;
    root.classList.remove("dune-night-dragging");
  };
  kit.on(root, "pointerup", end);
  kit.on(root, "pointercancel", end);

  return {
    frame(t, dt) {
      const key = `${clockTime(new Date())}|${view.canvas.width}x${view.canvas.height}`;
      if (key !== clockKey) drawClock();
      moonX = kitSmooth(moonX, target, 7, dt);
      gl.useProgram(prog.program);
      gl.uniform2f(prog.u("uRes"), view.canvas.width, view.canvas.height);
      gl.uniform1f(prog.u("uTime"), t);
      gl.uniform1f(prog.u("uMoonX"), moonX);
      gl.uniform3f(prog.u("uSky"), ...sky);
      gl.uniform3f(prog.u("uHor"), ...hor);
      gl.uniform3f(prog.u("uSand"), ...sand);
      gl.uniform3f(prog.u("uHalo"), ...haloGl);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.u("uClock"), 0);
      prog.draw();
    },
    destroy() {
      alive = false;
      gl.deleteTexture(tex);
      clockCanvas.width = clockCanvas.height = 0;
    },
  };
}

export default DuneNight;
