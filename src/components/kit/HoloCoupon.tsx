"use client";

/**
 * HoloCoupon — A coupon behind a holographic sticker whose rainbow follows the pointer; scratch it off, then click the code to copy it.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#scratch-card
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitGl, kitHex, kitMix, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi, type KitViewGL } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const holoCouponColors = {
  /** The dark page behind the coupon. */
  backdrop: "#151027",
  /** The coupon's card stock and the code box. */
  paper: "#ffffff",
  /** The stub, the label, the dashed code box and the discount. */
  accent: "#6d4aff",
  /** The heading and the code. */
  ink: "#1d1530",
};
export type HoloCouponColors = typeof holoCouponColors;

export interface HoloCouponProps {
  /** The discount printed under the sticker. */
  discount?: string;
  /** The code in the dashed box, copied when it's clicked. */
  code?: string;
  /** Called once, when enough of the sticker is scratched off and the rest dissolves. */
  onReveal?: () => void;
  /** Called with the code after it's been copied to the clipboard. */
  onCopy?: (code: string) => void;
  /** Change any of its colours; the rest keep their defaults (see holoCouponColors). */
  colors?: Partial<HoloCouponColors>;
  className?: string;
  style?: CSSProperties;
}

export function HoloCoupon({ discount = "25% OFF", code = "KINETIX-25", colors, onReveal, onCopy, className, style }: HoloCouponProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...holoCouponColors, ...colors });
  const revealCb = useRef(onReveal);
  revealCb.current = onReveal;
  const copyCb = useRef(onCopy);
  copyCb.current = onCopy;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as HoloCouponColors;
    return kitMount(el, (kit) =>
      holoCoupon(kit, {
        discount,
        code,
        colors: c,
        onReveal: () => revealCb.current?.(),
        onCopy: (c) => copyCb.current?.(c),
      })
    );
  }, [discount, code, palette]);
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

const TAU = Math.PI * 2;

/** The heaviest weights of Inter and JetBrains Mono load from Google Fonts along with the rest. */
const FONT_CSS =
  "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@700&display=swap');";
const FONT_SPECS = ['700 40px "Space Grotesk"', '700 16px "JetBrains Mono"', '500 16px "JetBrains Mono"', '600 14px "Inter"', '800 14px "Inter"'];

const CSS = `
.kx-holo-coupon-code{position:absolute;z-index:3;border:0;margin:0;padding:0;background:transparent;border-radius:10px;cursor:pointer;pointer-events:none;transition:background-color .2s ease, box-shadow .2s ease}
.kx-holo-coupon-code.is-live{pointer-events:auto}
.kx-holo-coupon-code.is-live:hover{background:var(--kx-holo-hover);box-shadow:0 0 0 2px var(--kx-holo-ring)}
.kx-holo-coupon-code.is-live:active{background:var(--kx-holo-press)}
.kx-holo-coupon-code:focus-visible{outline:2px solid var(--kx-holo-focus);outline-offset:3px}
.kx-holo-coupon-copied{position:absolute;z-index:4;transform:translate(-50%,6px) scale(.94);opacity:0;pointer-events:none;background:#16121f;color:#fff;font:600 12px Inter,sans-serif;padding:6px 11px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.35);transition:opacity .18s ease, transform .28s cubic-bezier(.2,.9,.3,1.3);white-space:nowrap}
.kx-holo-coupon-copied.show{opacity:1;transform:translate(-50%,0) scale(1)}`;

const HOLO_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes;
uniform vec4 uRect;
uniform float uRad;
uniform vec2 uMouse;
uniform float uTime;
uniform float uDis;
uniform float uDpr;
uniform sampler2D uMask;
uniform vec2 uTexel;
uniform vec3 uShade;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec3 hsv(float h, float s, float v){
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
void main(){
  vec2 frag = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 local = frag - uRect.xy;
  vec2 hs = uRect.zw * 0.5;
  vec2 q = abs(local - hs) - (hs - vec2(uRad));
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad;
  float shape = 1.0 - smoothstep(-0.8, 0.8, sd);
  if (shape <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec2 uv = clamp(local / uRect.zw, 0.0, 1.0);
  vec4 m = texture2D(uMask, uv);
  float sh = texture2D(uMask, uv - vec2(-0.8 * uTexel.x, 2.2 * uTexel.y)).a * 0.32 * shape * (1.0 - clamp(uDis, 0.0, 1.0));
  if (m.a <= 0.002 && sh <= 0.002) { gl_FragColor = vec4(0.0); return; }

  float ex = texture2D(uMask, uv + vec2(uTexel.x, 0.0)).r - texture2D(uMask, uv - vec2(uTexel.x, 0.0)).r;
  float ey = texture2D(uMask, uv + vec2(0.0, uTexel.y)).r - texture2D(uMask, uv - vec2(0.0, uTexel.y)).r;
  float ax = texture2D(uMask, uv + vec2(uTexel.x * 1.6, 0.0)).a - texture2D(uMask, uv - vec2(uTexel.x * 1.6, 0.0)).a;
  float ay = texture2D(uMask, uv + vec2(0.0, uTexel.y * 1.6)).a - texture2D(uMask, uv - vec2(0.0, uTexel.y * 1.6)).a;

  vec2 mp = (uMouse - uRect.xy) / uRect.zw;
  vec2 px = local / uDpr;
  float aspect = uRect.z / uRect.w;

  float n = noise(px * 0.012 + vec2(uTime * 0.04, 0.0)) * 0.55 + noise(px * 0.045) * 0.12;
  float h = uv.x * 0.85 + uv.y * 0.45 + n - mp.x * 0.9 - mp.y * 0.35 + uTime * 0.015;
  float grate = sin((px.x + px.y) * 1.7) * 0.5 + 0.5;
  h += grate * 0.035 + m.r * 0.18;
  vec3 rainbow = hsv(fract(h), 0.6, 1.0);
  float metal = 0.72 + 0.18 * noise(px * 0.9);
  vec3 col = mix(vec3(metal) * vec3(0.92, 0.94, 1.0), rainbow, 0.64);

  float band = sin((uv.x * aspect * 0.8 + uv.y) * 3.2 - (mp.x * aspect * 0.8 + mp.y) * 3.2);
  col *= 0.86 + 0.22 * band;
  vec2 dd = (uv - mp) * vec2(aspect, 1.0);
  col += vec3(1.0) * 0.4 * exp(-dot(dd, dd) * 9.0);

  vec2 g = px / 7.0; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float r = hash(id);
  float tw = pow(max(0.0, sin(uTime * 1.7 + r * 60.0 + (mp.x + mp.y) * 14.0)), 24.0) * step(0.83, r);
  float star = max(0.0, 1.0 - length(f) * 2.6)
    + max(0.0, 1.0 - abs(f.x) * 9.0) * max(0.0, 1.0 - abs(f.y) * 2.2) * 0.6
    + max(0.0, 1.0 - abs(f.y) * 9.0) * max(0.0, 1.0 - abs(f.x) * 2.2) * 0.6;
  col += vec3(1.0) * tw * star * 1.4;

  col += (-ex - ey) * 0.2;
  col = mix(col, col * vec3(0.8, 0.82, 0.95), m.r * 0.55);
  float lip = clamp(length(vec2(ax, ay)) * 1.6, 0.0, 1.0);
  col = mix(col, col * 0.5, lip * 0.65);

  float a = m.a * shape;
  if (uDis > 0.0) {
    float dn = noise(px * 0.05) * 0.7 + noise(px * 0.16) * 0.3;
    a *= smoothstep(uDis - 0.03, uDis + 0.03, dn);
    col += vec3(1.0, 0.97, 1.0) * smoothstep(0.07, 0.0, abs(dn - uDis)) * 1.4 * step(0.002, m.a);
  }
  float outA = a + sh * (1.0 - a);
  vec3 outC = (col * a + uShade * sh * (1.0 - a)) / max(outA, 0.0001);
  gl_FragColor = vec4(clamp(outC, 0.0, 1.0), outA);
}`;

interface Off {
  c: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
}

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function offscreen(w: number, h: number, dpr: number): Off {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("HoloCoupon: no 2D canvas");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, ctx, w, h, dpr };
}

/** Loads the fonts, then calls `fn` once they're in (and again when the font stylesheet itself arrives). */
function whenFontsReady(kit: Kit, id: string, css: string, specs: string[], fn: () => void) {
  kit.css(id, css);
  let live = true;
  kit.cleanup(() => {
    live = false;
  });
  const run = () => {
    if (!document.fonts) return;
    Promise.all(specs.map((f) => document.fonts.load(f).catch(() => []))).then(() => {
      if (live) fn();
    });
  };
  run();
  const tag = document.getElementById(`kinetix-kit-${id}`);
  if (tag) kit.on(tag, "load", run);
}

function spacing(c: CanvasRenderingContext2D, px: number) {
  if ("letterSpacing" in c) c.letterSpacing = px + "px";
}

/** A colour scaled by `k` (keeps its hue, unlike mixing in black or white), then moved by `add` on every channel. */
function tone(hex: string, k: number, add = 0) {
  const [r, g, b] = kitRgb(hex);
  return kitHex(r * k + add, g * k + add, b * k + add);
}

/** A colour with its hue turned by `deg` degrees, keeping its brightness (as CSS hue-rotate does). */
function hueTurn(hex: string, deg: number) {
  const [r, g, b] = kitRgb(hex);
  const a = (deg * Math.PI) / 180;
  const cs = Math.cos(a);
  const sn = Math.sin(a);
  return kitHex(
    r * (0.213 + cs * 0.787 - sn * 0.213) + g * (0.715 - cs * 0.715 - sn * 0.715) + b * (0.072 - cs * 0.072 + sn * 0.928),
    r * (0.213 - cs * 0.213 + sn * 0.143) + g * (0.715 + cs * 0.285 + sn * 0.14) + b * (0.072 - cs * 0.072 - sn * 0.283),
    r * (0.213 - cs * 0.213 - sn * 0.787) + g * (0.715 - cs * 0.715 + sn * 0.715) + b * (0.072 + cs * 0.928 + sn * 0.072)
  );
}

function star4(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  if (r <= 0.2) return;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.quadraticCurveTo(x, y, x, y + r);
  c.quadraticCurveTo(x, y, x - r, y);
  c.quadraticCurveTo(x, y, x, y - r);
  c.fill();
}

function jaggedBlob(c: CanvasRenderingContext2D, x: number, y: number, r: number, rng: () => number) {
  const n = 9;
  const a0 = rng() * TAU;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    const rad = r * (0.7 + rng() * 0.45);
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i) c.lineTo(px, py);
    else c.moveTo(px, py);
  }
  c.closePath();
  c.fill();
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      // no clipboard at all
    }
    ta.remove();
    return ok;
  }
}

/**
 * The coating that gets scratched: a canvas whose alpha is "still covered", in the coating's own box (CSS px),
 * plus a coarse grid so progress never needs a readback.
 */
class Coating {
  w = 1;
  h = 1;
  dpr = 1;
  mask: Off = offscreen(1, 1, 1);
  grid = new Uint8Array(0);
  GW: number;
  GH = 1;
  cleared = 0;
  private paint: Paint = () => {};
  private sized = false;

  constructor(cols: number) {
    this.GW = cols;
  }

  private wipe() {
    const c = this.mask.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.mask.c.width, this.mask.c.height);
    c.restore();
  }

  resize(w: number, h: number, dpr: number, paint: Paint) {
    const old = this.sized ? this.mask : null;
    this.paint = paint;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.mask = offscreen(w, h, dpr);
    if (!this.sized) {
      this.GH = Math.max(6, Math.round((this.GW * h) / w));
      this.grid = new Uint8Array(this.GW * this.GH);
      this.sized = true;
    }
    if (old) {
      paint(this.mask.ctx, w, h);
      const c = this.mask.ctx;
      c.save();
      c.globalCompositeOperation = "destination-in";
      c.drawImage(old.c, 0, 0, w, h);
      c.restore();
    } else this.fill();
  }

  fill() {
    this.wipe();
    this.paint(this.mask.ctx, this.w, this.h);
    this.grid.fill(0);
    this.cleared = 0;
  }

  clearAll() {
    this.wipe();
    this.grid.fill(1);
    this.cleared = this.grid.length;
  }

  mark(x: number, y: number, r: number) {
    const { GW, GH, grid } = this;
    const cx = (x / this.w) * GW;
    const cy = (y / this.h) * GH;
    const rx = (r / this.w) * GW;
    const ry = (r / this.h) * GH;
    const i0 = Math.max(0, Math.floor(cx - rx));
    const i1 = Math.min(GW - 1, Math.ceil(cx + rx));
    const j0 = Math.max(0, Math.floor(cy - ry));
    const j1 = Math.min(GH - 1, Math.ceil(cy + ry));
    let fresh = 0;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5 - cx) / rx;
        const dy = (j + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1 && !grid[j * GW + i]) {
          grid[j * GW + i] = 1;
          fresh++;
        }
      }
    }
    this.cleared += fresh;
    return fresh;
  }

  scratch(x0: number, y0: number, x1: number, y1: number, r: number, rng: () => number) {
    const c = this.mask.ctx;
    c.save();
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = "#000";
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(len / (r * 0.3)));
    let fresh = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + dx * t;
      const y = y0 + dy * t;
      jaggedBlob(c, x, y, r * (0.82 + rng() * 0.3), rng);
      if (rng() < 0.4) {
        const a = rng() * TAU;
        jaggedBlob(c, x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, r * (0.18 + rng() * 0.22), rng);
      }
      fresh += this.mark(x, y, r * 0.88);
    }
    c.restore();
    return fresh;
  }

  progress() {
    return this.cleared / this.grid.length;
  }

  /** How much of a box (0..1 of the coating) is scratched off. */
  region(u0: number, v0: number, u1: number, v1: number) {
    const i0 = Math.floor(u0 * this.GW);
    const i1 = Math.ceil(u1 * this.GW) - 1;
    const j0 = Math.floor(v0 * this.GH);
    const j1 = Math.ceil(v1 * this.GH) - 1;
    let n = 0;
    let k = 0;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        n++;
        k += this.grid[j * this.GW + i];
      }
    return n ? k / n : 0;
  }
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layout {
  W: number;
  H: number;
  dpr: number;
  cx: number;
  cy: number;
  cw: number;
  ch: number;
  s: number;
  stubW: number;
  mainW: number;
  pad: number;
  headH: number;
  fine: number;
  /** The sticker. */
  st: Rect;
  /** The code box. */
  code: Rect;
  /** The code box in the sticker's 0..1 space. */
  codeN: [number, number, number, number];
}

interface Fleck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  s: number;
  ph: number;
  hue: number;
  life: number;
  max: number;
}

interface Spark {
  x: number;
  y: number;
  r: number;
  d: number;
  life: number;
}

function holoCoupon(
  kit: Kit,
  opts: { discount: string; code: string; colors: HoloCouponColors; onReveal: () => void; onCopy: (code: string) => void }
): KitApi {
  const C = opts.colors;
  // The accent's lighter glow (the ready-to-copy pulse and focus ring).
  const glow = kitShade(C.accent, 0.35);
  const shade = kitGl(kitShade(C.accent, -0.75));
  const stage = kit.stage;
  const baseV = kit.canvas2d();
  // Without WebGL the sticker is a flat rainbow drawn on the top canvas.
  let glV: KitViewGL | null = null;
  try {
    glV = kit.canvasGL({ alpha: true });
  } catch {
    glV = null;
  }
  const topV = kit.canvas2d();
  const gl = glV ? glV.gl : null;
  const top = topV.ctx;
  const coat = new Coating(110);
  const rng = kitRand(4242);
  // Set by layout(), which onResize runs right away.
  let L: Layout;
  let revealed = false;
  let dissolve = 0;
  let doneT = 0;
  let clock = 0;
  let copiedOnce = false;
  let dirty = true;
  let press = 0;
  let live = true;
  const flecks: Fleck[] = [];
  const sparks: Spark[] = [];
  const ptr = { x: -999, y: -999, inside: false, dir: 0 };
  const mouse = { x: 0, y: 0, init: false };
  let scratching = false;
  let pid: number | null = null;
  let last: [number, number] = [0, 0];
  let lastT = 0;
  let pillTimer: ReturnType<typeof setTimeout> | undefined;

  const quad = gl ? kit.quad(gl, HOLO_FRAG) : null;
  const tex = gl ? gl.createTexture() : null;
  if (gl) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  let fallback: Off | null = null;

  kit.css("holo-coupon", CSS);
  const btn = kit.el("button", "kx-holo-coupon-code");
  btn.type = "button";
  btn.tabIndex = -1;
  btn.setAttribute("aria-label", `Copy the code ${opts.code}`);
  btn.style.setProperty("--kx-holo-hover", kitAlpha(C.accent, 0.07));
  btn.style.setProperty("--kx-holo-ring", kitAlpha(C.accent, 0.35));
  btn.style.setProperty("--kx-holo-press", kitAlpha(C.accent, 0.12));
  btn.style.setProperty("--kx-holo-focus", glow);
  const pill = kit.el("span", "kx-holo-coupon-copied");
  pill.textContent = "✓ Copied";
  stage.style.cursor = "none";
  kit.cleanup(() => {
    live = false;
    clearTimeout(pillTimer);
  });

  const setLive = (on: boolean) => {
    btn.classList.toggle("is-live", on);
    btn.tabIndex = on ? 0 : -1;
  };

  kit.on(btn, "click", () => {
    if (!btn.classList.contains("is-live")) return;
    void copyText(opts.code).then((ok) => {
      if (!live) return;
      copiedOnce = true;
      pill.textContent = ok ? `✓ Copied ${opts.code}` : "Press ⌘C to copy";
      pill.classList.add("show");
      clearTimeout(pillTimer);
      pillTimer = setTimeout(() => pill.classList.remove("show"), 1600);
      if (ok) opts.onCopy(opts.code);
    });
  });

  function paintCoating(c: CanvasRenderingContext2D, w: number, h: number) {
    const s = L.s;
    rr(c, 0, 0, w, h, 12 * s);
    c.fillStyle = "rgb(0,0,0)";
    c.fill();
    c.save();
    rr(c, 0, 0, w, h, 12 * s);
    c.clip();
    c.fillStyle = "rgb(255,0,0)";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `${Math.max(8, 10 * s)}px Inter, sans-serif`;
    const gap = 24 * s;
    for (let y = gap / 2, row = 0; y < h; y += gap, row++) {
      for (let x = row % 2 ? gap : gap / 2; x < w; x += gap * 1.5) {
        const dx = x - w / 2;
        const dy = y - h / 2;
        if (Math.abs(dy) < h * 0.17 && Math.abs(dx) < w * 0.4) continue;
        c.fillText("✦", x, y);
      }
    }
    c.font = `800 ${Math.max(10, h * 0.105)}px Inter, sans-serif`;
    spacing(c, 3 * s);
    c.fillText("SCRATCH TO REVEAL", w / 2, h / 2, w * 0.86);
    spacing(c, 0);
    c.restore();
  }

  function layout() {
    const W = baseV.w;
    const H = baseV.h;
    const dpr = baseV.dpr;
    let cw = Math.min(W - 40, 500);
    let ch = cw * 0.52;
    if (ch > H - 80) {
      ch = H - 80;
      cw = ch / 0.52;
    }
    const cx = Math.round((W - cw) / 2);
    const cy = Math.round((H - ch) / 2);
    const s = cw / 500;
    const stubW = cw * 0.24;
    const mainW = cw - stubW;
    const pad = 20 * s;
    const headH = 54 * s;
    const fine = 26 * s;
    const st: Rect = { x: cx + pad, y: cy + headH, w: mainW - pad * 2, h: ch - headH - fine };
    const codeW = st.w * 0.68;
    const codeH = st.h * 0.3;
    const code: Rect = { x: st.x + (st.w - codeW) / 2, y: st.y + st.h * 0.6, w: codeW, h: codeH };
    const codeN: [number, number, number, number] = [
      (code.x - st.x) / st.w,
      (code.y - st.y) / st.h,
      (code.x + code.w - st.x) / st.w,
      (code.y + code.h - st.y) / st.h,
    ];
    L = { W, H, dpr, cx, cy, cw, ch, s, stubW, mainW, pad, headH, fine, st, code, codeN };
    drawCoupon(baseV.ctx);
    coat.resize(st.w, st.h, dpr, paintCoating);
    if (revealed) coat.clearAll();
    dirty = true;
    Object.assign(btn.style, { left: code.x + "px", top: code.y + "px", width: code.w + "px", height: code.h + "px" });
    Object.assign(pill.style, { left: code.x + code.w / 2 + "px", top: code.y - 34 * Math.max(0.8, s) + "px" });
    if (!mouse.init) {
      mouse.x = st.x + st.w / 2;
      mouse.y = st.y + st.h / 2;
      mouse.init = true;
    }
    if (!gl) fallback = offscreen(st.w, st.h, dpr);
  }

  function drawCoupon(c: CanvasRenderingContext2D) {
    const { W, H, cx, cy, cw, ch, s, stubW, mainW, headH, fine, st, code, dpr } = L;
    c.clearRect(0, 0, W, H);
    let g = c.createRadialGradient(W * 0.25, H * 0.1, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
    g.addColorStop(0, tone(C.backdrop, 2.08));
    g.addColorStop(0.5, C.backdrop);
    g.addColorStop(1, kitShade(C.backdrop, -0.53));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,255,255,0.045)";
    for (let y = 9; y < H; y += 18) for (let x = 9; x < W; x += 18) c.fillRect(x, y, 1.2, 1.2);

    const px = cx + mainW;
    const notch = 10 * s;
    const r = 16 * s;
    const outline = () => {
      c.beginPath();
      c.moveTo(cx + r, cy);
      c.lineTo(px - notch, cy);
      c.arc(px, cy, notch, Math.PI, 0, true);
      c.lineTo(cx + cw - r, cy);
      c.arcTo(cx + cw, cy, cx + cw, cy + r, r);
      c.lineTo(cx + cw, cy + ch - r);
      c.arcTo(cx + cw, cy + ch, cx + cw - r, cy + ch, r);
      c.lineTo(px + notch, cy + ch);
      c.arc(px, cy + ch, notch, 0, Math.PI, true);
      c.lineTo(cx + r, cy + ch);
      c.arcTo(cx, cy + ch, cx, cy + ch - r, r);
      c.lineTo(cx, cy + r);
      c.arcTo(cx, cy, cx + r, cy, r);
      c.closePath();
    };
    c.save();
    c.shadowColor = "rgba(0,0,0,0.55)";
    c.shadowBlur = 44 * s * dpr;
    c.shadowOffsetY = 22 * s * dpr;
    outline();
    c.fillStyle = kitMix(C.paper, C.accent, 0.055);
    c.fill();
    c.restore();

    c.save();
    outline();
    c.clip();
    g = c.createLinearGradient(cx, cy, cx, cy + ch);
    g.addColorStop(0, C.paper);
    g.addColorStop(1, kitMix(C.paper, C.accent, 0.09));
    c.fillStyle = g;
    c.fillRect(cx, cy, mainW, ch);
    g = c.createLinearGradient(px, cy, cx + cw, cy + ch);
    g.addColorStop(0, kitShade(C.accent, 0.1));
    g.addColorStop(1, tone(C.accent, 0.89, -26));
    c.fillStyle = g;
    c.fillRect(px, cy, stubW, ch);
    c.strokeStyle = "rgba(255,255,255,0.08)";
    c.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.arc(px + stubW / 2, cy + ch / 2, 10 * s + i * 9 * s, 0, TAU);
      c.stroke();
    }

    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillStyle = C.accent;
    c.font = `700 ${Math.max(7.5, 10.5 * s)}px Inter, sans-serif`;
    spacing(c, 2.6 * s);
    c.fillText("KINETIX MEMBERS", st.x, cy + headH * 0.36);
    spacing(c, 0);
    c.fillStyle = C.ink;
    c.font = `600 ${Math.max(10, 14 * s)}px Inter, sans-serif`;
    c.fillText("Scratch to reveal your discount", st.x, cy + headH * 0.7, st.w);

    rr(c, st.x, st.y, st.w, st.h, 12 * s);
    g = c.createLinearGradient(st.x, st.y, st.x + st.w, st.y + st.h);
    g.addColorStop(0, kitMix(C.paper, C.accent, 0.11));
    g.addColorStop(1, kitMix(C.paper, C.accent, 0.2));
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = kitAlpha(C.accent, 0.18);
    c.stroke();

    c.textAlign = "center";
    c.textBaseline = "middle";
    const big = st.h * 0.36;
    c.font = `700 ${big}px "Space Grotesk", sans-serif`;
    spacing(c, -0.02 * big);
    g = c.createLinearGradient(st.x, st.y, st.x + st.w, st.y);
    g.addColorStop(0, tone(C.accent, 0.79, -27));
    g.addColorStop(1, tone(hueTurn(C.accent, 15), 0.85));
    c.fillStyle = g;
    c.fillText(opts.discount, st.x + st.w / 2, st.y + st.h * 0.33);
    spacing(c, 0);

    rr(c, code.x, code.y, code.w, code.h, 10 * s);
    c.fillStyle = C.paper;
    c.fill();
    c.setLineDash([5 * s, 4 * s]);
    c.strokeStyle = kitAlpha(C.accent, 0.75);
    c.lineWidth = 1.4;
    c.stroke();
    c.setLineDash([]);
    const icon = code.h * 0.32;
    const ix = code.x + code.w - code.h * 0.62;
    const iy = code.y + code.h / 2;
    const textCx = code.x + (code.w - code.h * 0.55) / 2 + code.h * 0.08;
    c.fillStyle = C.ink;
    c.font = `700 ${code.h * 0.4}px "JetBrains Mono", ui-monospace, monospace`;
    spacing(c, 1.2 * s);
    c.fillText(opts.code, textCx, iy + 0.5, code.w - code.h * 0.9);
    spacing(c, 0);
    c.strokeStyle = C.accent;
    c.lineWidth = 1.4;
    rr(c, ix - icon * 0.35, iy - icon * 0.55, icon * 0.8, icon * 0.9, 2 * s);
    c.stroke();
    c.fillStyle = C.paper;
    rr(c, ix - icon * 0.6 + 0.5, iy - icon * 0.3, icon * 0.8, icon * 0.9, 2 * s);
    c.fill();
    c.stroke();

    c.textAlign = "left";
    c.fillStyle = kitMix(kitMix(C.ink, C.paper, 0.5), C.accent, 0.1);
    c.font = `500 ${Math.max(7, 9.5 * s)}px Inter, sans-serif`;
    c.fillText("One use per customer · ends 31 Dec · kinetixUI sample", st.x, cy + ch - fine * 0.48, st.w);

    // stub
    const scx = px + stubW / 2;
    c.fillStyle = "rgba(255,255,255,0.95)";
    star4(c, scx, cy + ch * 0.17, 10 * s);
    c.save();
    c.translate(scx, cy + ch * 0.55);
    c.rotate(-Math.PI / 2);
    c.textAlign = "center";
    c.font = `700 ${stubW * 0.2}px "Space Grotesk", sans-serif`;
    spacing(c, 5 * s);
    c.fillStyle = "#ffffff";
    c.fillText("COUPON", 0, -stubW * 0.06);
    c.font = `500 ${stubW * 0.085}px "JetBrains Mono", monospace`;
    spacing(c, 1.5 * s);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fillText("No. 0025", 0, stubW * 0.17);
    spacing(c, 0);
    c.restore();

    c.strokeStyle = kitAlpha(C.accent, 0.4);
    c.lineWidth = 1.2;
    c.setLineDash([3 * s, 4 * s]);
    c.beginPath();
    c.moveTo(px, cy + notch + 3);
    c.lineTo(px, cy + ch - notch - 3);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  function upload() {
    if (!gl) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, coat.mask.c);
    dirty = false;
  }

  function spawnFleck(x: number, y: number, vx: number, vy: number) {
    if (flecks.length > 360) flecks.shift();
    flecks.push({
      x,
      y,
      vx,
      vy,
      a: rng() * TAU,
      va: (rng() - 0.5) * 20,
      s: (1.3 + rng() * 2.4) * Math.max(0.8, L.s),
      ph: rng() * TAU,
      hue: rng() * 360,
      life: 0,
      max: 1 + rng() * 0.9,
    });
  }

  function reveal() {
    revealed = true;
    doneT = clock;
    setLive(true);
    stage.style.cursor = "default";
    const { st } = L;
    for (let i = 0; i < 46; i++) {
      sparks.push({ x: st.x + rng() * st.w, y: st.y + rng() * st.h, r: (3 + rng() * 6) * Math.max(0.8, L.s), d: rng() * 0.6, life: 0 });
    }
    opts.onReveal();
  }

  function scratchTo(x0: number, y0: number, x1: number, y1: number, dt: number) {
    const { st, s } = L;
    const r = 14 * Math.max(0.8, s);
    const fresh = coat.scratch(x0 - st.x, y0 - st.y, x1 - st.x, y1 - st.y, r, rng);
    dirty = true;
    if (fresh > 0) {
      const vx = dt ? (x1 - x0) / dt : 0;
      const vy = dt ? (y1 - y0) / dt : 0;
      const n = Math.min(8, Math.ceil(fresh * 0.32));
      for (let i = 0; i < n; i++) {
        spawnFleck(
          x1 + (rng() - 0.5) * r * 1.4,
          y1 + (rng() - 0.5) * r * 1.4,
          (rng() - 0.5) * 200 + vx * 0.12,
          -60 - rng() * 150 + vy * 0.08
        );
      }
    }
    if (!revealed) {
      if (coat.region(...L.codeN) > 0.8) setLive(true);
      if (coat.progress() > 0.58) reveal();
    }
  }

  const toLocal = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    if (revealed || e.button > 0 || e.target === btn) return;
    scratching = true;
    pid = e.pointerId;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // capture isn't available for this pointer
    }
    const [x, y] = toLocal(e);
    Object.assign(ptr, { x, y, inside: true });
    last = [x, y];
    lastT = performance.now();
    scratchTo(x, y, x, y, 0);
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    const [x, y] = toLocal(e);
    if (ptr.inside) {
      const mvx = x - ptr.x;
      const mvy = y - ptr.y;
      if (Math.abs(mvx) + Math.abs(mvy) > 0.5) ptr.dir = kitSmooth(ptr.dir, kitClamp(mvx * 0.08, -1, 1), 18, 0.016);
    }
    Object.assign(ptr, { x, y, inside: true });
    if (!scratching || e.pointerId !== pid || revealed) return;
    let evs = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    if (!evs.length) evs = [e];
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastT) / 1000);
    lastT = now;
    for (const ev of evs) {
      const [cx, cy] = toLocal(ev);
      scratchTo(last[0], last[1], cx, cy, dt / evs.length);
      last = [cx, cy];
      if (revealed) break;
    }
  });
  const end = (e: PointerEvent) => {
    if (e.pointerId === pid) {
      scratching = false;
      pid = null;
    }
  };
  kit.on<PointerEvent>(stage, "pointerup", end);
  kit.on<PointerEvent>(stage, "pointercancel", end);
  kit.on(stage, "pointerleave", () => {
    if (!scratching) ptr.inside = false;
  });

  function drawCoin(x: number, y: number, k: number) {
    const r = 17 * Math.max(0.85, L.s);
    const c = top;
    c.save();
    c.translate(x, y);
    c.fillStyle = kitAlpha(kitShade(C.accent, -0.88), 0.3);
    c.beginPath();
    c.ellipse(4, 6 - k * 3, r, r * (1 - 0.45 * k), 0, 0, TAU);
    c.fill();
    c.rotate(ptr.dir * 0.5 * k);
    c.scale(1, 1 - 0.42 * k);
    const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "#d7dae2");
    g.addColorStop(1, "#858a96");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(70,74,84,0.55)";
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      c.moveTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
      c.lineTo(Math.cos(a) * r * 0.99, Math.sin(a) * r * 0.99);
    }
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.beginPath();
    c.arc(0, 0, r * 0.76, 0, TAU);
    c.stroke();
    c.fillStyle = "rgba(84,90,104,0.8)";
    c.font = `700 ${r * 0.62}px "Space Grotesk", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("25", 0, r * 0.04);
    c.restore();
  }

  function drawTop(t: number, dt: number) {
    const { W, H, dpr, code, s } = L;
    const c = top;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);

    if (revealed && !copiedOnce) {
      const age = t - doneT;
      const ph = (age % 1.9) / 1.9;
      if (age > 0.9) {
        const grow = ph * 9 * s;
        rr(c, code.x - grow, code.y - grow, code.w + grow * 2, code.h + grow * 2, 10 * s + grow);
        c.strokeStyle = kitAlpha(glow, 0.7 * (1 - ph));
        c.lineWidth = 2;
        c.stroke();
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      const k = (p.life - p.d) / 0.9;
      if (k > 1) {
        sparks.splice(i, 1);
        continue;
      }
      if (k < 0) continue;
      c.fillStyle = `rgba(255,255,255,${1 - k})`;
      star4(c, p.x, p.y - k * 10, p.r * Math.sin(k * Math.PI));
    }

    for (let i = flecks.length - 1; i >= 0; i--) {
      const f = flecks[i];
      f.life += dt;
      f.vy += 1300 * dt;
      f.vx *= Math.exp(-2 * dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.a += f.va * dt;
      if (f.y > H + 20 || f.life > f.max) {
        flecks.splice(i, 1);
        continue;
      }
      const fy = Math.max(0.18, Math.abs(Math.cos(f.a * 1.3 + f.ph)));
      const b = Math.abs(Math.sin(f.a + f.ph));
      const cs = Math.cos(f.a);
      const sn = Math.sin(f.a);
      c.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * f.x, dpr * f.y);
      c.globalAlpha = Math.min(1, (f.max - f.life) * 3);
      c.fillStyle = `hsl(${(f.hue + f.a * 40) % 360},85%,${62 + b * 28}%)`;
      const z = f.s;
      c.beginPath();
      c.moveTo(-z, -0.5 * z * fy);
      c.lineTo(0.9 * z, -0.7 * z * fy);
      c.lineTo(z, 0.5 * z * fy);
      c.lineTo(-0.7 * z, 0.65 * z * fy);
      c.closePath();
      c.fill();
    }
    c.globalAlpha = 1;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    press = kitSmooth(press, scratching ? 1 : 0, 16, dt);
    if (ptr.inside && !revealed) drawCoin(ptr.x, ptr.y, press);
  }

  function drawFallback() {
    // Only if WebGL is unavailable: a flat rainbow foil through the same mask.
    if (!fallback) return;
    const { st } = L;
    const c = fallback.ctx;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, st.w, st.h);
    const g = c.createLinearGradient(0, 0, st.w, st.h);
    ["#c9d6ff", "#ffc9f0", "#fff1b8", "#c4ffe6", "#c9d6ff"].forEach((col, i) => g.addColorStop(i / 4, col));
    c.fillStyle = g;
    c.fillRect(0, 0, st.w, st.h);
    c.globalCompositeOperation = "destination-in";
    c.drawImage(coat.mask.c, 0, 0, st.w, st.h);
    c.globalCompositeOperation = "source-over";
    top.drawImage(fallback.c, st.x, st.y, st.w, st.h);
  }

  baseV.onResize(layout);
  whenFontsReady(kit, "holo-coupon-fonts", FONT_CSS, FONT_SPECS, layout);

  return {
    frame(t, dt) {
      clock = t;
      const { st } = L;
      const tx = ptr.inside ? ptr.x : st.x + st.w / 2 + Math.cos(t * 0.5) * st.w * 0.42;
      const ty = ptr.inside ? ptr.y : st.y + st.h / 2 + Math.sin(t * 0.7) * st.h * 0.35;
      mouse.x = kitSmooth(mouse.x, tx, ptr.inside ? 9 : 2.5, dt);
      mouse.y = kitSmooth(mouse.y, ty, ptr.inside ? 9 : 2.5, dt);
      if (revealed && dissolve < 1.12) {
        dissolve = Math.min(1.12, dissolve + dt / 1.15);
        if (dissolve >= 1.12) {
          coat.clearAll();
          dirty = true;
        }
      }
      if (gl && glV && quad) {
        if (dirty) upload();
        const d = glV.dpr;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (dissolve < 1.12) {
          gl.useProgram(quad.program);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.uniform1i(quad.u("uMask"), 0);
          gl.uniform2f(quad.u("uRes"), glV.canvas.width, glV.canvas.height);
          gl.uniform4f(quad.u("uRect"), st.x * d, st.y * d, st.w * d, st.h * d);
          gl.uniform1f(quad.u("uRad"), 12 * L.s * d);
          gl.uniform2f(quad.u("uMouse"), mouse.x * d, mouse.y * d);
          gl.uniform1f(quad.u("uTime"), t);
          gl.uniform1f(quad.u("uDis"), revealed ? dissolve : 0);
          gl.uniform1f(quad.u("uDpr"), d);
          gl.uniform2f(quad.u("uTexel"), 1.3 / st.w, 1.3 / st.h);
          gl.uniform3f(quad.u("uShade"), ...shade);
          quad.draw();
        }
      }
      drawTop(t, dt);
      if (!gl && !revealed) drawFallback();
    },
  };
}

export default HoloCoupon;
