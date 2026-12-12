"use client";

/**
 * WatchMovement — A clean watch face; under the lens is the blueprint of the movement, every gear turning in time with the second hand.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#x-ray-lens
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitLerp, kitMix, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const watchMovementColors = {
  /** The surface the watch lies on. */
  backdrop: "#ece8e1",
  /** The strap. */
  strap: "#363940",
  /** The steel of the case, lugs and crown. */
  case: "#c9ccd2",
  /** The watch face. */
  dial: "#fdfcf9",
  /** The blueprint under the lens; its lines are a light tint of it. */
  blueprint: "#0f4f93",
};
export type WatchMovementColors = typeof watchMovementColors;

export interface WatchMovementProps {
  /** Change any of its colours; the rest keep their defaults (see watchMovementColors). */
  colors?: Partial<WatchMovementColors>;
  className?: string;
  style?: CSSProperties;
}

export function WatchMovement({ colors, className, style }: WatchMovementProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...watchMovementColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as WatchMovementColors;
    return kitMount(el, (kit) => watchMovement(kit, c));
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

const TAU = Math.PI * 2;

/** The blueprint's lettering is Share Tech Mono, which isn't a system font: it loads from Google Fonts with the rest. */
const FONT_CSS =
  "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@500;700&family=JetBrains+Mono:wght@500&family=Share+Tech+Mono&family=Space+Grotesk:wght@600&display=swap');";
const FONT_SPECS = ['500 10px "Share Tech Mono"', '700 14px "Inter"', '500 10px "Inter"', '600 14px "Space Grotesk"', '500 10px "JetBrains Mono"'];

/** Two colours multiplied, like a surface of colour `a` under light of colour `b`. Never lighter than either. */
function mul(a: string, b: string) {
  const x = kitRgb(a);
  const y = kitRgb(b);
  return kitHex((x[0] * y[0]) / 255, (x[1] * y[1]) / 255, (x[2] * y[2]) / 255);
}

/** Each channel times k: brighter without washing toward white. */
function boost(hex: string, k: number) {
  const [r, g, b] = kitRgb(hex);
  return kitHex(r * k, g * k, b * k);
}

/** Rough brightness, 0..1. */
function luma(hex: string) {
  const [r, g, b] = kitRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

interface Off {
  c: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
}

type Pt = [number, number];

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
  if (!ctx) throw new Error("WatchMovement: no 2D canvas");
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

function smoothClosed(c: CanvasRenderingContext2D, pts: Pt[]) {
  c.beginPath();
  const n = pts.length;
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  c.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    c.quadraticCurveTo(p[0], p[1], m[0], m[1]);
  }
  c.closePath();
}

function lensShadow(c: CanvasRenderingContext2D, x: number, y: number, r: number, dpr: number) {
  c.save();
  c.shadowColor = "rgba(0,0,0,0.55)";
  c.shadowBlur = r * 0.4 * dpr;
  c.shadowOffsetY = r * 0.1 * dpr;
  c.beginPath();
  c.arc(x, y, r + 2, 0, TAU);
  c.fillStyle = "#000";
  c.fill();
  c.restore();
}

/** A wheel of the going train, in units of the dial radius. */
interface Gear {
  /** Teeth on the wheel and on its pinion (0: no pinion). */
  nw: number;
  np: number;
  /** Pitch radii of the wheel and pinion. */
  rw: number;
  rp: number;
  x: number;
  y: number;
  /** Current angle. */
  a: number;
  /** Club teeth (escape wheel). */
  club?: number;
}

interface Train {
  P: number;
  B: Gear;
  C: Gear;
  T: Gear;
  F: Gear;
  E: Gear;
  bal: { x: number; y: number; r: number };
  pivot: { x: number; y: number; dir: Pt };
}

interface Sprite {
  c: HTMLCanvasElement;
  size: number;
}

interface Sprites {
  B: Sprite;
  C: Sprite;
  T: Sprite;
  F: Sprite;
  E: Sprite;
  bal: Sprite;
}

interface Layout {
  W: number;
  H: number;
  dpr: number;
  cx: number;
  cy: number;
  /** Case and dial radius. */
  R: number;
  Rd: number;
  /** Lens radius, small and big. */
  r0: number;
  r1: number;
  train: Train;
}

function buildTrain(): Train {
  const P = 0.06;
  const mk = (rw: number, rp: number): Gear => {
    const nw = Math.round((TAU * rw) / P);
    const np = rp ? Math.max(5, Math.round((TAU * rp) / P)) : 0;
    return { nw, np, rw: (nw * P) / TAU, rp: np ? (np * P) / TAU : 0, x: 0, y: 0, a: 0 };
  };
  const C = mk(0.3, 0.075);
  const B = mk(0.33, 0);
  const T = mk(0.24, 0.065);
  const F = mk(0.21, 0.06);
  const E = mk(0.125, 0.045);
  const place = (g: Gear, ref: Gear, dist: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    g.x = ref.x + Math.cos(a) * dist;
    g.y = ref.y + Math.sin(a) * dist;
  };
  place(B, C, B.rw + C.rp, 215);
  place(T, C, C.rw + T.rp, 22);
  place(F, T, T.rw + F.rp, 80);
  place(E, F, F.rw + E.rp, 125);
  E.club = 15;
  const bal = { x: -0.3, y: 0.5, r: 0.19 };
  const dx = bal.x - E.x;
  const dy = bal.y - E.y;
  const dl = Math.hypot(dx, dy);
  const dir: Pt = [dx / dl, dy / dl];
  const pivot = { x: E.x + dir[0] * 0.2, y: E.y + dir[1] * 0.2, dir };
  return { P, B, C, T, F, E, bal, pivot };
}

function handShape(c: CanvasRenderingContext2D, len: number, back: number, w: number) {
  c.beginPath();
  c.moveTo(0, -len);
  c.lineTo(w / 2, -len * 0.04);
  c.lineTo(w * 0.28, back);
  c.lineTo(-w * 0.28, back);
  c.lineTo(-w / 2, -len * 0.04);
  c.closePath();
}

function toothed(c: CanvasRenderingContext2D, n: number, r: number, m: number, club: boolean) {
  const ra = r + m * 0.95;
  const rd = r - m * 1.15;
  const ta = TAU / n;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = i * ta;
    if (club) {
      const pts: Pt[] = [
        [rd, a],
        [ra, a + ta * 0.34],
        [ra, a + ta * 0.46],
        [rd + (ra - rd) * 0.4, a + ta * 0.6],
        [rd, a + ta * 0.7],
      ];
      pts.forEach(([rad, ang], j) => {
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (i === 0 && j === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.arc(0, 0, rd, a + ta * 0.7, a + ta);
    } else {
      if (i === 0) c.moveTo(Math.cos(a - ta * 0.5) * rd, Math.sin(a - ta * 0.5) * rd);
      c.arc(0, 0, rd, a - ta * 0.5, a - ta * 0.27);
      c.lineTo(Math.cos(a - ta * 0.13) * ra, Math.sin(a - ta * 0.13) * ra);
      c.lineTo(Math.cos(a + ta * 0.13) * ra, Math.sin(a + ta * 0.13) * ra);
      c.lineTo(Math.cos(a + ta * 0.27) * rd, Math.sin(a + ta * 0.27) * rd);
      c.arc(0, 0, rd, a + ta * 0.27, a + ta * 0.5);
    }
  }
  c.closePath();
}

/** The angle that keeps gear B meshed with gear A (radius rA, at angle aA) when B has radius rB and nB teeth. */
function meshAngle(A: Gear, aA: number, rA: number, Bg: Gear, rB: number, nB: number) {
  const th = Math.atan2(Bg.y - A.y, Bg.x - A.x);
  return th + Math.PI + Math.PI / nB - (rA / rB) * (aA - th);
}

/** The second hand's step: a quick overshoot and settle at the start of each second. */
function easeTick(f: number) {
  if (f >= 0.16) return 1;
  const x = f / 0.16 - 1;
  const c1 = 1.70158;
  return 1 + (c1 + 1) * x * x * x + c1 * x * x;
}

function watchMovement(kit: Kit, pal: WatchMovementColors): KitApi {
  const stage = kit.stage;
  // The blueprint's lines are its own hue lifted toward white (or sunk toward black, if the sheet is pale).
  const paleSheet = luma(pal.blueprint) > 0.55;
  const lifted = boost(pal.blueprint, 1.9);
  const sheetTone = (t: number) => (paleSheet ? kitShade(pal.blueprint, -t) : kitShade(lifted, t));
  const sheetInk = (t: number, a: number) => kitAlpha(sheetTone(t), a);
  const LINE = sheetInk(0.79, 0.95);
  const SUB = sheetInk(0.57, 0.6);
  const DIM = sheetInk(0.53, 0.3);
  const GLOW = sheetInk(0.5, 0.1);
  const SECOND = paleSheet ? "rgba(229,83,45,0.95)" : "rgba(255,190,150,0.95)";
  const lensDark = kitShade(pal.blueprint, -0.8);
  const lensEdge = sheetInk(0.63, 0.3);
  // The dial's printing and hands: dark on a light dial, light on a dark one.
  const dialInk = luma(pal.dial) > 0.5 ? "#1b1d22" : "#f4f2ec";

  function glowStroke(c: CanvasRenderingContext2D, lw: number, color: string) {
    c.lineWidth = lw * 3;
    c.strokeStyle = GLOW;
    c.stroke();
    c.lineWidth = lw;
    c.strokeStyle = color;
    c.stroke();
  }

  const view = kit.canvas2d();
  const ctx = view.ctx;
  const p = kit.pointer(stage);
  // Set by layout(), which onResize runs right away.
  let L: Layout;
  let watch: Off;
  let glare: Off;
  let bp: Off;
  let sprites: Sprites;
  const lens = { x: 0, y: 0, k: 0, big: false, init: false };
  let downAt: Pt | null = null;
  stage.style.cursor = "pointer";
  const T0 = (() => {
    const d = new Date();
    return Date.now() / 1000 - (d.getSeconds() + d.getMilliseconds() / 1000);
  })();

  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    downAt = [e.clientX, e.clientY];
  });
  kit.on<PointerEvent>(stage, "pointerup", (e) => {
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 8) lens.big = !lens.big;
    downAt = null;
  });

  function layout() {
    const W = view.w;
    const H = view.h;
    const dpr = view.dpr;
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.min(W * 0.34, H * 0.37);
    const Rd = R * 0.86;
    const m = Math.min(W, H);
    L = { W, H, dpr, cx, cy, R, Rd, r0: kitClamp(m * 0.2, 60, 96), r1: kitClamp(m * 0.36, 110, 170), train: buildTrain() };
    watch = offscreen(W, H, dpr);
    bakeWatch(watch.ctx);
    glare = offscreen(W, H, dpr);
    bakeGlare(glare.ctx);
    bp = offscreen(W, H, dpr);
    bakeBlueprint(bp.ctx);
    sprites = bakeSprites();
    if (!lens.init) {
      lens.x = cx;
      lens.y = cy;
      lens.init = true;
    }
  }

  /* ---- the watch ---- */
  function bakeWatch(c: CanvasRenderingContext2D) {
    const { W, H, cx, cy, R, Rd, dpr } = L;
    // Shadows on the backdrop are the backdrop itself under a warm dark filter, so they always darken it.
    const vignette = mul(pal.backdrop, "#413122");
    const cast = mul(pal.backdrop, "#362717");
    const drop = mul(pal.backdrop, "#2b2117");
    let g: CanvasGradient = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, pal.backdrop);
    g.addColorStop(1, mul(pal.backdrop, "#e6e4de"));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(cx, cy, Math.min(W, H) * 0.3, cx, cy, Math.max(W, H) * 0.8);
    g.addColorStop(0, kitAlpha(vignette, 0));
    g.addColorStop(1, kitAlpha(vignette, 0.2));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(cx + R * 0.08, cy + R * 0.14, R * 0.6, cx + R * 0.08, cy + R * 0.14, R * 1.5);
    g.addColorStop(0, kitAlpha(cast, 0.32));
    g.addColorStop(1, kitAlpha(cast, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    // straps
    const sw = R * 1.08;
    const strap = (dirY: number) => {
      const y0 = cy + dirY * R * 0.6;
      const y1 = dirY < 0 ? -6 : H + 6;
      c.beginPath();
      c.moveTo(cx - sw / 2, y0);
      c.lineTo(cx - sw * 0.46, y1);
      c.lineTo(cx + sw * 0.46, y1);
      c.lineTo(cx + sw / 2, y0);
      c.closePath();
    };
    for (const d of [-1, 1]) {
      c.save();
      c.shadowColor = kitAlpha(drop, 0.3);
      c.shadowBlur = 16 * dpr;
      c.shadowOffsetY = 6 * dpr;
      strap(d);
      g = c.createLinearGradient(cx - sw / 2, 0, cx + sw / 2, 0);
      g.addColorStop(0, kitShade(pal.strap, -0.4));
      g.addColorStop(0.5, pal.strap);
      g.addColorStop(1, kitShade(pal.strap, -0.46));
      c.fillStyle = g;
      c.fill();
      c.restore();
      c.save();
      strap(d);
      c.clip();
      const r = kitRand(d > 0 ? 3 : 4);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.025})`;
        c.fillRect(cx - sw / 2 + r() * sw, r() * H, 1, 1);
      }
      c.restore();
      c.setLineDash([4, 3]);
      c.strokeStyle = "rgba(225,225,232,0.32)";
      c.lineWidth = 1.1;
      c.beginPath();
      const yA = cy + d * R * 0.6;
      const yB = d < 0 ? 0 : H;
      c.moveTo(cx - sw / 2 + 8, yA);
      c.lineTo(cx - sw * 0.46 + 8, yB);
      c.moveTo(cx + sw / 2 - 8, yA);
      c.lineTo(cx + sw * 0.46 - 8, yB);
      c.stroke();
      c.setLineDash([]);
    }
    // keeper on the lower strap, holes on the upper
    const ky = cy + R * 1.42;
    if (ky < H - 6) {
      rr(c, cx - sw * 0.5, ky, sw, R * 0.14, 3);
      c.fillStyle = kitShade(pal.strap, -0.55);
      c.fill();
      c.strokeStyle = "rgba(255,255,255,0.08)";
      c.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const hy = cy - R * (1.35 + i * 0.22);
      if (hy < 6) break;
      c.fillStyle = kitShade(pal.strap, -0.66);
      c.beginPath();
      c.ellipse(cx, hy, R * 0.035, R * 0.045, 0, 0, TAU);
      c.fill();
    }

    // The metal: lighter for polished faces, and multiplied by itself for the darker ones, so a gold case
    // stays gold all the way round.
    const hi = (t: number) => kitShade(pal.case, t);
    const lo = (t: number) => kitShade(mul(pal.case, pal.case), t);
    // lugs
    for (const sy of [-1, 1])
      for (const sx of [-1, 1]) {
        const lx = cx + sx * sw * 0.42;
        g = c.createLinearGradient(lx - R * 0.08, 0, lx + R * 0.08, 0);
        g.addColorStop(0, lo(-0.1));
        g.addColorStop(0.5, hi(0.78));
        g.addColorStop(1, lo(-0.21));
        c.fillStyle = g;
        rr(c, lx - R * 0.075, sy < 0 ? cy - R * 1.04 : cy + R * 0.62, R * 0.15, R * 0.42, R * 0.05);
        c.fill();
      }
    // crown
    g = c.createLinearGradient(0, cy - R * 0.1, 0, cy + R * 0.1);
    g.addColorStop(0, hi(0.78));
    g.addColorStop(0.5, lo(-0.08));
    g.addColorStop(1, hi(0.3));
    c.fillStyle = g;
    rr(c, cx + R * 0.94, cy - R * 0.09, R * 0.14, R * 0.18, R * 0.035);
    c.fill();
    c.strokeStyle = kitAlpha(lo(-0.62), 0.45);
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 1; i < 6; i++) {
      const x = cx + R * 0.97 + i * R * 0.018;
      c.moveTo(x, cy - R * 0.085);
      c.lineTo(x, cy + R * 0.085);
    }
    c.stroke();

    // case
    c.save();
    c.shadowColor = kitAlpha(drop, 0.4);
    c.shadowBlur = 26 * dpr;
    c.shadowOffsetY = 12 * dpr;
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.fillStyle = pal.case;
    c.fill();
    c.restore();
    if (typeof c.createConicGradient === "function") {
      const cg = c.createConicGradient(-0.4, cx, cy);
      const stops: [number, string][] = [
        [0, hi(0.82)],
        [0.12, lo(0)],
        [0.25, hi(0.72)],
        [0.4, lo(-0.2)],
        [0.55, hi(0.78)],
        [0.7, lo(0.02)],
        [0.85, hi(0.62)],
        [1, hi(0.82)],
      ];
      stops.forEach(([o, col]) => cg.addColorStop(o, col));
      g = cg;
    } else {
      g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R);
      g.addColorStop(0, hi(0.82));
      g.addColorStop(1, lo(-0.1));
    }
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.fill();
    g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.5, kitMix(pal.case, lo(0), 0.35));
    g.addColorStop(1, lo(-0.19));
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, R * 0.94, 0, TAU);
    c.fill();
    c.fillStyle = lo(-0.5);
    c.beginPath();
    c.arc(cx, cy, R * 0.885, 0, TAU);
    c.fill();

    // dial
    g = c.createRadialGradient(cx - Rd * 0.2, cy - Rd * 0.25, 0, cx, cy, Rd);
    g.addColorStop(0, pal.dial);
    g.addColorStop(1, mul(pal.dial, "#edebe6"));
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, Rd, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(0,0,0,0.018)";
    c.lineWidth = 1;
    for (let rr2 = 4; rr2 < Rd; rr2 += 2.2) {
      c.beginPath();
      c.arc(cx, cy, rr2, 0, TAU);
      c.stroke();
    }
    c.save();
    c.translate(cx, cy);
    for (let i = 0; i < 60; i++) {
      if (i % 5 === 0) continue;
      c.save();
      c.rotate((i / 60) * TAU);
      c.fillStyle = kitAlpha(dialInk, 0.55);
      c.fillRect(-0.45, -Rd * 0.975, 0.9, Rd * 0.045);
      c.restore();
    }
    for (let i = 0; i < 12; i++) {
      if (i === 3) continue;
      c.save();
      c.rotate((i / 12) * TAU);
      const w = Rd * 0.028;
      c.shadowColor = "rgba(0,0,0,0.18)";
      c.shadowBlur = 2 * dpr;
      c.shadowOffsetY = 1 * dpr;
      c.fillStyle = dialInk;
      if (i === 0) {
        c.fillRect(-w * 1.6, -Rd * 0.9, w, Rd * 0.2);
        c.fillRect(w * 0.6, -Rd * 0.9, w, Rd * 0.2);
      } else c.fillRect(-w / 2, -Rd * 0.9, w, Rd * 0.18);
      c.restore();
    }
    c.restore();
    // date window
    rr(c, cx + Rd * 0.6, cy - Rd * 0.075, Rd * 0.17, Rd * 0.15, 2);
    c.fillStyle = "#ffffff";
    c.fill();
    c.strokeStyle = "rgba(0,0,0,0.3)";
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = "#1b1d22";
    c.font = `600 ${Rd * 0.1}px "Space Grotesk", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(String(new Date().getDate()), cx + Rd * 0.685, cy + Rd * 0.005);
    c.font = `700 ${Rd * 0.085}px Inter, sans-serif`;
    spacing(c, Rd * 0.025);
    c.fillStyle = dialInk;
    c.fillText("KINETIX", cx + Rd * 0.0125, cy - Rd * 0.42);
    c.font = `500 ${Rd * 0.042}px Inter, sans-serif`;
    spacing(c, Rd * 0.02);
    c.fillStyle = kitMix(dialInk, pal.dial, 0.5);
    c.fillText("AUTOMATIC", cx + Rd * 0.01, cy - Rd * 0.31);
    c.font = `500 ${Rd * 0.042}px "JetBrains Mono", monospace`;
    spacing(c, Rd * 0.01);
    c.fillStyle = kitMix(dialInk, pal.dial, 0.6);
    c.fillText("CAL. KX-01", cx, cy + Rd * 0.46);
    spacing(c, 0);
  }

  function bakeGlare(c: CanvasRenderingContext2D) {
    const { cx, cy, Rd } = L;
    c.save();
    c.beginPath();
    c.arc(cx, cy, Rd, 0, TAU);
    c.clip();
    const g = c.createLinearGradient(cx - Rd, cy - Rd, cx + Rd * 0.3, cy + Rd * 0.3);
    g.addColorStop(0, "rgba(255,255,255,0.32)");
    g.addColorStop(0.5, "rgba(255,255,255,0.04)");
    g.addColorStop(0.62, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(cx - Rd, cy - Rd, Rd * 2, Rd * 2);
    c.restore();
    c.strokeStyle = "rgba(255,255,255,0.18)";
    c.lineWidth = 3;
    c.lineCap = "round";
    c.beginPath();
    c.arc(cx, cy, Rd * 0.94, Math.PI * 0.1, Math.PI * 0.38);
    c.stroke();
  }

  function drawHands(c: CanvasRenderingContext2D, hrA: number, minA: number, secA: number, blueprint: boolean) {
    const { cx, cy, Rd } = L;
    c.save();
    c.translate(cx, cy);
    const pieces: [number, number, number, number][] = [
      [hrA, Rd * 0.52, Rd * 0.12, Rd * 0.075],
      [minA, Rd * 0.8, Rd * 0.14, Rd * 0.06],
    ];
    for (const [a, len, back, w] of pieces) {
      c.save();
      c.rotate(a);
      handShape(c, len, back, w);
      if (blueprint) {
        c.strokeStyle = sheetInk(1, 0.9);
        c.lineWidth = 1;
        c.stroke();
        c.setLineDash([2, 3]);
        c.beginPath();
        c.moveTo(0, back);
        c.lineTo(0, -len);
        c.strokeStyle = SUB;
        c.stroke();
        c.setLineDash([]);
      } else {
        c.shadowColor = "rgba(0,0,0,0.28)";
        c.shadowBlur = 4 * L.dpr;
        c.shadowOffsetX = 2 * L.dpr;
        c.shadowOffsetY = 3 * L.dpr;
        c.fillStyle = dialInk;
        c.fill();
        c.shadowColor = "transparent";
        c.fillStyle = "#f6f2e6";
        handShape(c, len * 0.86, -len * 0.25, w * 0.32);
        c.fill();
      }
      c.restore();
    }
    c.save();
    c.rotate(secA);
    if (blueprint) {
      c.strokeStyle = SECOND;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, Rd * 0.2);
      c.lineTo(0, -Rd * 0.9);
      c.stroke();
      c.beginPath();
      c.arc(0, Rd * 0.14, Rd * 0.035, 0, TAU);
      c.stroke();
    } else {
      c.shadowColor = "rgba(0,0,0,0.25)";
      c.shadowBlur = 3 * L.dpr;
      c.shadowOffsetX = 2 * L.dpr;
      c.shadowOffsetY = 3 * L.dpr;
      c.strokeStyle = "#e5532d";
      c.lineWidth = 1.6;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(0, Rd * 0.2);
      c.lineTo(0, -Rd * 0.9);
      c.stroke();
      c.fillStyle = "#e5532d";
      c.beginPath();
      c.arc(0, Rd * 0.14, Rd * 0.035, 0, TAU);
      c.fill();
    }
    c.restore();
    if (!blueprint) {
      c.fillStyle = "#e5532d";
      c.beginPath();
      c.arc(0, 0, Rd * 0.032, 0, TAU);
      c.fill();
      c.fillStyle = pal.case;
      c.beginPath();
      c.arc(0, 0, Rd * 0.012, 0, TAU);
      c.fill();
    } else {
      c.strokeStyle = LINE;
      c.beginPath();
      c.arc(0, 0, Rd * 0.032, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  /* ---- the blueprint ---- */
  function bakeSprites(): Sprites {
    const { Rd, dpr, train } = L;
    const m = (train.P * Rd) / Math.PI;
    const make = (g: Gear, extra?: (c: CanvasRenderingContext2D, rw: number) => void): Sprite => {
      const rw = g.rw * Rd;
      const size = 2 * (rw + m * 1.3) + 8;
      const o = offscreen(size, size, dpr);
      const c = o.ctx;
      c.translate(size / 2, size / 2);
      c.lineJoin = "round";
      toothed(c, g.club || g.nw, rw, g.club ? m * 1.3 : m, !!g.club);
      glowStroke(c, 1.1, LINE);
      const rim = rw - m * 2.4;
      c.beginPath();
      c.arc(0, 0, rim, 0, TAU);
      glowStroke(c, 0.9, SUB);
      const spokes = g.club ? 4 : 5;
      const hub = Math.max(rw * 0.2, 4);
      c.beginPath();
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * TAU;
        const half = Math.max(1.6, rw * 0.045);
        const nx = -Math.sin(a);
        const ny = Math.cos(a);
        for (const s of [-1, 1]) {
          c.moveTo(Math.cos(a) * hub + nx * half * s, Math.sin(a) * hub + ny * half * s);
          c.lineTo(Math.cos(a) * rim + nx * half * 1.6 * s, Math.sin(a) * rim + ny * half * 1.6 * s);
        }
      }
      glowStroke(c, 0.8, SUB);
      c.beginPath();
      c.arc(0, 0, hub, 0, TAU);
      glowStroke(c, 0.9, LINE);
      if (g.np) {
        c.setLineDash([3, 2]);
        toothed(c, g.np, g.rp * Rd, m, false);
        glowStroke(c, 0.9, sheetInk(0.79, 0.75));
        c.setLineDash([]);
      }
      c.beginPath();
      c.arc(0, 0, Math.max(1.5, rw * 0.05), 0, TAU);
      glowStroke(c, 0.8, LINE);
      if (extra) extra(c, rw);
      return { c: o.c, size };
    };
    const { B, C, T, F, E, bal } = train;
    const barrel = make(B, (c, rw) => {
      c.beginPath();
      const turns = 8;
      for (let i = 0; i <= 400; i++) {
        const k = i / 400;
        const a = k * turns * TAU;
        const rad = rw * (0.22 + 0.5 * k);
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      glowStroke(c, 0.6, sheetInk(0.57, 0.5));
      c.setLineDash([2, 2]);
      toothed(c, 24, rw * 0.6, rw * 0.035, true);
      glowStroke(c, 0.7, DIM);
      c.setLineDash([]);
      c.beginPath();
      c.rect(-rw * 0.06, -rw * 0.06, rw * 0.12, rw * 0.12);
      glowStroke(c, 0.9, LINE);
    });
    // balance wheel
    const br = bal.r * Rd;
    const size = br * 2 + 16;
    const o = offscreen(size, size, dpr);
    const c = o.ctx;
    c.translate(size / 2, size / 2);
    c.beginPath();
    c.arc(0, 0, br, 0, TAU);
    glowStroke(c, 1.2, LINE);
    c.beginPath();
    c.arc(0, 0, br * 0.86, 0, TAU);
    glowStroke(c, 0.9, SUB);
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      for (const sgn of [-1, 1]) {
        c.moveTo(nx * 2 * sgn, ny * 2 * sgn);
        c.lineTo(Math.cos(a) * br * 0.86 + nx * 2.2 * sgn, Math.sin(a) * br * 0.86 + ny * 2.2 * sgn);
      }
    }
    glowStroke(c, 0.8, SUB);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const x = Math.cos(a) * br * 1.03;
      const y = Math.sin(a) * br * 1.03;
      c.beginPath();
      c.arc(x, y, Math.max(1.8, br * 0.045), 0, TAU);
      glowStroke(c, 0.8, LINE);
    }
    c.beginPath();
    c.arc(0, 0, br * 0.22, 0, TAU);
    glowStroke(c, 0.8, SUB);
    c.beginPath();
    c.arc(0, br * 0.22, 1.6, 0, TAU);
    glowStroke(c, 0.8, LINE);
    return { B: barrel, C: make(C), T: make(T), F: make(F), E: make(E), bal: { c: o.c, size } };
  }

  function bakeBlueprint(c: CanvasRenderingContext2D) {
    const { W, H, cx, cy, R, Rd, train } = L;
    const { B, C, T, F, E, bal, pivot } = train;
    const X = (u: number) => cx + u * Rd;
    const Y = (v: number) => cy + v * Rd;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.75);
    g.addColorStop(0, pal.blueprint);
    g.addColorStop(1, kitShade(pal.blueprint, -0.44));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const rnd = kitRand(21);
    const speck = sheetTone(0.75);
    for (let i = 0; i < (W * H) / 70; i++) {
      c.fillStyle = kitAlpha(speck, 0.015 + rnd() * 0.03);
      c.fillRect(rnd() * W, rnd() * H, 1, 1);
    }
    c.lineWidth = 1;
    const minor = 12;
    c.beginPath();
    for (let x = cx % minor; x < W; x += minor) {
      c.moveTo(Math.round(x) + 0.5, 0);
      c.lineTo(Math.round(x) + 0.5, H);
    }
    for (let y = cy % minor; y < H; y += minor) {
      c.moveTo(0, Math.round(y) + 0.5);
      c.lineTo(W, Math.round(y) + 0.5);
    }
    c.strokeStyle = sheetInk(0.57, 0.06);
    c.stroke();
    c.beginPath();
    for (let x = cx % (minor * 5); x < W; x += minor * 5) {
      c.moveTo(Math.round(x) + 0.5, 0);
      c.lineTo(Math.round(x) + 0.5, H);
    }
    for (let y = cy % (minor * 5); y < H; y += minor * 5) {
      c.moveTo(0, Math.round(y) + 0.5);
      c.lineTo(W, Math.round(y) + 0.5);
    }
    c.strokeStyle = sheetInk(0.57, 0.13);
    c.stroke();

    c.lineJoin = "round";
    // centre lines
    c.setLineDash([14, 4, 2, 4]);
    c.beginPath();
    c.moveTo(0, cy);
    c.lineTo(W, cy);
    c.moveTo(cx, 0);
    c.lineTo(cx, H);
    c.strokeStyle = DIM;
    c.lineWidth = 1;
    c.stroke();
    c.setLineDash([]);

    // strap + lugs + case outline
    const sw = R * 1.08;
    c.setLineDash([6, 4]);
    c.beginPath();
    for (const d of [-1, 1]) {
      const y0 = cy + d * R * 0.6;
      const y1 = d < 0 ? 0 : H;
      c.moveTo(cx - sw / 2, y0);
      c.lineTo(cx - sw * 0.46, y1);
      c.moveTo(cx + sw / 2, y0);
      c.lineTo(cx + sw * 0.46, y1);
    }
    glowStroke(c, 0.9, SUB);
    c.setLineDash([]);
    for (const sy of [-1, 1])
      for (const sx of [-1, 1]) {
        const lx = cx + sx * sw * 0.42;
        rr(c, lx - R * 0.075, sy < 0 ? cy - R * 1.04 : cy + R * 0.62, R * 0.15, R * 0.42, R * 0.05);
        glowStroke(c, 0.9, SUB);
      }
    const rings: [number, string, number][] = [
      [R, LINE, 1.2],
      [R * 0.94, SUB, 0.9],
      [R * 0.885, DIM, 0.9],
      [Rd * 0.985, SUB, 0.9],
    ];
    for (const [rad, col, lw] of rings) {
      c.beginPath();
      c.arc(cx, cy, rad, 0, TAU);
      glowStroke(c, lw, col);
    }
    rr(c, cx + R * 0.94, cy - R * 0.09, R * 0.14, R * 0.18, R * 0.035);
    glowStroke(c, 1, LINE);
    // winding stem + keyless works
    c.beginPath();
    c.moveTo(cx + R * 0.94, cy - Rd * 0.02);
    c.lineTo(X(0.52), cy - Rd * 0.02);
    c.moveTo(cx + R * 0.94, cy + Rd * 0.02);
    c.lineTo(X(0.52), cy + Rd * 0.02);
    glowStroke(c, 0.9, LINE);
    c.save();
    c.translate(X(0.6), Y(-0.17));
    toothed(c, 16, Rd * 0.085, Rd * 0.012, false);
    glowStroke(c, 0.8, SUB);
    c.restore();
    smoothClosed(c, [
      [X(0.48), Y(0.08)],
      [X(0.7), Y(0.06)],
      [X(0.82), Y(0.16)],
      [X(0.62), Y(0.2)],
    ]);
    c.setLineDash([4, 3]);
    glowStroke(c, 0.8, SUB);
    c.setLineDash([]);

    // bridges (hidden lines)
    c.setLineDash([5, 4]);
    const bridges: Pt[][] = [
      [
        [-0.74, -0.2],
        [-0.62, -0.56],
        [-0.3, -0.68],
        [0.04, -0.56],
        [0.12, -0.26],
        [-0.04, -0.06],
        [-0.36, 0.06],
        [-0.66, 0.06],
      ],
      [
        [0.06, -0.06],
        [0.32, -0.1],
        [0.58, 0.08],
        [0.66, 0.44],
        [0.5, 0.76],
        [0.26, 0.82],
        [0.1, 0.62],
        [0.18, 0.36],
        [0.04, 0.16],
      ],
      [
        [-0.6, 0.55],
        [-0.46, 0.26],
        [-0.18, 0.32],
        [-0.1, 0.6],
        [-0.28, 0.78],
        [-0.54, 0.76],
      ],
    ];
    for (const pts of bridges) {
      smoothClosed(
        c,
        pts.map(([u, v]): Pt => [X(u), Y(v)])
      );
      glowStroke(c, 0.9, SUB);
    }
    c.setLineDash([]);
    const screws: Pt[] = [
      [-0.62, -0.38],
      [-0.02, -0.4],
      [0.5, 0.0],
      [0.4, 0.7],
      [-0.48, 0.66],
    ];
    for (const [u, v] of screws) {
      c.beginPath();
      c.arc(X(u), Y(v), Rd * 0.035, 0, TAU);
      glowStroke(c, 0.9, LINE);
      c.beginPath();
      c.moveTo(X(u) - Rd * 0.025, Y(v) - Rd * 0.008);
      c.lineTo(X(u) + Rd * 0.025, Y(v) + Rd * 0.008);
      glowStroke(c, 0.8, LINE);
    }
    // jewels + arbor crosses
    for (const g2 of [B, C, T, F, E, bal, pivot]) {
      const x = X(g2.x);
      const y = Y(g2.y);
      c.beginPath();
      c.arc(x, y, Rd * 0.026, 0, TAU);
      glowStroke(c, 0.8, "rgba(255,170,190,0.85)");
      c.beginPath();
      c.moveTo(x - Rd * 0.06, y);
      c.lineTo(x + Rd * 0.06, y);
      c.moveTo(x, y - Rd * 0.06);
      c.lineTo(x, y + Rd * 0.06);
      c.strokeStyle = DIM;
      c.lineWidth = 0.8;
      c.stroke();
    }

    // dimensions
    const arrow = (x: number, y: number, a: number) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - Math.cos(a - 0.3) * 7, y - Math.sin(a - 0.3) * 7);
      c.lineTo(x - Math.cos(a + 0.3) * 7, y - Math.sin(a + 0.3) * 7);
      c.closePath();
      c.fillStyle = LINE;
      c.fill();
    };
    c.font = '500 10px "Share Tech Mono", "JetBrains Mono", monospace';
    spacing(c, 1);
    const dimY = Math.min(H - 18, Y(1.3));
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(X(-1), cy + 6);
    c.lineTo(X(-1), dimY + 6);
    c.moveTo(X(1), cy + 6);
    c.lineTo(X(1), dimY + 6);
    c.strokeStyle = SUB;
    c.lineWidth = 0.8;
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(X(-1), dimY);
    c.lineTo(X(1), dimY);
    glowStroke(c, 0.9, LINE);
    arrow(X(-1), dimY, Math.PI);
    arrow(X(1), dimY, 0);
    c.textAlign = "center";
    c.textBaseline = "bottom";
    c.fillStyle = LINE;
    c.fillText("Ø 30.00", cx, dimY - 4);
    // centre distance C–T
    {
      const ax = X(C.x);
      const ay = Y(C.y);
      const bx = X(T.x);
      const by = Y(T.y);
      const a = Math.atan2(by - ay, bx - ax);
      const off = -Rd * 0.13;
      const nx = -Math.sin(a) * off;
      const ny = Math.cos(a) * off;
      c.beginPath();
      c.moveTo(ax + nx, ay + ny);
      c.lineTo(bx + nx, by + ny);
      glowStroke(c, 0.8, LINE);
      arrow(ax + nx, ay + ny, a + Math.PI);
      arrow(bx + nx, by + ny, a);
      c.save();
      c.translate((ax + bx) / 2 + nx * 1.4, (ay + by) / 2 + ny * 1.4);
      c.rotate(a);
      c.textBaseline = "middle";
      c.fillText("a 3.63", 0, 0);
      c.restore();
    }

    // labels with leaders
    const labels: [string, number, number, number, number][] = [
      ["MAINSPRING BARREL", B.x - B.rw * 0.45, B.y - B.rw * 0.8, -1.0, -1.0],
      [`CENTER WHEEL · ${C.nw}T`, C.x + C.rw * 0.5, C.y - C.rw * 0.75, 0.42, -1.04],
      [`3RD WHEEL · ${T.nw}T`, T.x + T.rw * 0.75, T.y - T.rw * 0.45, 1.06, -0.44],
      ["WINDING STEM", 0.86, 0.02, 1.06, 0.22],
      ["4TH WHEEL · 1 REV/MIN", F.x + F.rw * 0.8, F.y + F.rw * 0.3, 1.04, 0.64],
      ["ESCAPE WHEEL · 15T", E.x + E.rw * 0.4, E.y + E.rw * 0.85, 0.66, 1.12],
      ["PALLET FORK", pivot.x - 0.02, pivot.y + 0.04, -0.16, 1.1],
      ["BALANCE · Ø 9.70", bal.x - bal.r * 0.75, bal.y + bal.r * 0.55, -1.02, 0.88],
    ];
    c.font = '500 10px "Share Tech Mono", "JetBrains Mono", monospace';
    spacing(c, 1.1);
    c.textBaseline = "alphabetic";
    for (const [text, au, av, lu, lv] of labels) {
      const ax = X(au);
      const ay = Y(av);
      const tw = c.measureText(text).width;
      let lx = X(lu);
      const ly = kitClamp(Y(lv), 16, H - 10);
      const left = lu >= 0;
      if (left) lx = Math.min(lx, W - 10 - tw);
      else lx = Math.max(lx, 10 + tw);
      const ex = left ? lx - 3 : lx + 3;
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(ex, ly + 3);
      c.lineTo(left ? lx + tw : lx - tw, ly + 3);
      c.strokeStyle = SUB;
      c.lineWidth = 0.8;
      c.stroke();
      c.fillStyle = LINE;
      c.beginPath();
      c.arc(ax, ay, 2, 0, TAU);
      c.fill();
      c.textAlign = left ? "left" : "right";
      c.fillText(text, lx, ly);
    }

    // title block + note
    const tw2 = 176;
    const th2 = 46;
    const tx = W - tw2 - 14;
    const ty = H - th2 - 12;
    c.strokeStyle = LINE;
    c.lineWidth = 1;
    c.strokeRect(tx + 0.5, ty + 0.5, tw2, th2);
    c.beginPath();
    c.moveTo(tx, ty + th2 / 2 + 0.5);
    c.lineTo(tx + tw2, ty + th2 / 2 + 0.5);
    c.moveTo(tx + tw2 * 0.55 + 0.5, ty + th2 / 2);
    c.lineTo(tx + tw2 * 0.55 + 0.5, ty + th2);
    c.stroke();
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillStyle = LINE;
    c.font = '600 10.5px "Share Tech Mono", "JetBrains Mono", monospace';
    c.fillText("KINETIX · CAL. KX-01", tx + 8, ty + th2 * 0.27);
    c.font = '500 9.5px "Share Tech Mono", "JetBrains Mono", monospace';
    c.fillStyle = SUB;
    c.fillText("SCALE 4:1", tx + 8, ty + th2 * 0.76);
    c.fillText("SHEET 1/1", tx + tw2 * 0.55 + 8, ty + th2 * 0.76);
    c.textAlign = "left";
    c.fillText("MOVEMENT · DIAL SIDE REMOVED", 14, 20);
    spacing(c, 0);
  }

  function drawMovement(T: number, secA: number) {
    const { cx, cy, Rd, train } = L;
    const { B, C, T: T3, F, E, bal, pivot } = train;
    F.a = secA;
    T3.a = meshAngle(F, F.a, F.rp, T3, T3.rw, T3.nw);
    C.a = meshAngle(T3, T3.a, T3.rp, C, C.rw, C.nw);
    B.a = meshAngle(C, C.a, C.rp, B, B.rw, B.nw);
    E.a = meshAngle(F, F.a, F.rw, E, E.rp, E.np);
    const balA = 2.4 * Math.sin(Math.PI * T);
    const forkA = 0.11 * Math.tanh(7 * Math.sin(Math.PI * T));

    const wheels: [Gear, Sprite][] = [
      [B, sprites.B],
      [C, sprites.C],
      [T3, sprites.T],
      [F, sprites.F],
      [E, sprites.E],
    ];
    for (const [g, s] of wheels) {
      ctx.save();
      ctx.translate(cx + g.x * Rd, cy + g.y * Rd);
      ctx.rotate(g.a);
      ctx.drawImage(s.c, -s.size / 2, -s.size / 2, s.size, s.size);
      ctx.restore();
    }
    // balance + hairspring
    const bx = cx + bal.x * Rd;
    const by = cy + bal.y * Rd;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(balA);
    ctx.drawImage(sprites.bal.c, -sprites.bal.size / 2, -sprites.bal.size / 2, sprites.bal.size, sprites.bal.size);
    ctx.restore();
    ctx.beginPath();
    const turns = 6.5;
    const r0 = bal.r * Rd * 0.12;
    const r1 = bal.r * Rd * 0.66;
    for (let i = 0; i <= 260; i++) {
      const k = i / 260;
      const a = k * turns * TAU + balA * (1 - k) * 0.9;
      const rad = r0 + (r1 - r0) * k;
      const x = bx + Math.cos(a) * rad;
      const y = by + Math.sin(a) * rad;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.strokeStyle = sheetInk(0.79, 0.6);
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // pallet fork
    const px = cx + pivot.x * Rd;
    const py = cy + pivot.y * Rd;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(forkA);
    const d = pivot.dir;
    const lever = 0.16 * Rd;
    const ex = d[0] * lever;
    const ey = d[1] * lever;
    const toE: Pt = [(E.x - pivot.x) * Rd, (E.y - pivot.y) * Rd];
    const baseA = Math.atan2(toE[1], toE[0]);
    const er = E.rw * Rd;
    const arm = (side: number): Pt => {
      const a = baseA + Math.PI + side * 0.62;
      return [toE[0] + Math.cos(a) * er * 1.06, toE[1] + Math.sin(a) * er * 1.06];
    };
    const a1 = arm(1);
    const a2 = arm(-1);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.moveTo(ex + -d[1] * 4, ey + d[0] * 4);
    ctx.lineTo(ex + d[0] * 6 + -d[1] * 4, ey + d[1] * 6 + d[0] * 4);
    ctx.moveTo(ex - -d[1] * 4, ey - d[0] * 4);
    ctx.lineTo(ex + d[0] * 6 - -d[1] * 4, ey + d[1] * 6 - d[0] * 4);
    ctx.moveTo(ex - d[1] * 4, ey + d[0] * 4);
    ctx.lineTo(ex + d[1] * 4, ey - d[0] * 4);
    ctx.moveTo(0, 0);
    ctx.lineTo(a1[0], a1[1]);
    ctx.moveTo(0, 0);
    ctx.lineTo(a2[0], a2[1]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = sheetInk(0.5, 0.12);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = LINE;
    ctx.stroke();
    for (const a of [a1, a2]) {
      ctx.save();
      ctx.translate(a[0], a[1]);
      ctx.rotate(Math.atan2(a[1], a[0]));
      ctx.fillStyle = "rgba(255,170,190,0.85)";
      ctx.fillRect(-3, -2, 6, 4);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, Rd * 0.02), 0, TAU);
    ctx.strokeStyle = LINE;
    ctx.stroke();
    ctx.restore();
  }

  function loupeRim(x: number, y: number, r: number) {
    const v = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
    v.addColorStop(0, kitAlpha(lensDark, 0));
    v.addColorStop(1, kitAlpha(lensDark, 0.45));
    ctx.fillStyle = v;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.lineWidth = r * 0.045;
    ctx.strokeStyle = lensEdge;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.978, 0, TAU);
    ctx.stroke();
    const lw = Math.max(7, r * 0.1);
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, "#4a4e57");
    g.addColorStop(0.4, "#16181c");
    g.addColorStop(0.7, "#0c0d10");
    g.addColorStop(1, "#353840");
    ctx.lineWidth = lw;
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r + lw / 2, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * TAU;
      const r0 = r + lw * 0.3;
      const r1 = r + lw * 0.85;
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(x, y, r + 0.5, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.arc(x, y, r + lw + 0.5, 0, TAU);
    ctx.stroke();
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.035;
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.87, Math.PI * 1.08, Math.PI * 1.33);
    ctx.stroke();
    ctx.lineCap = "butt";
  }

  view.onResize(layout);
  whenFontsReady(kit, "watch-movement-fonts", FONT_CSS, FONT_SPECS, layout);

  return {
    frame(t, dt) {
      const { W, H, cx, cy, Rd, dpr } = L;
      const T = Date.now() / 1000 - T0;
      const tick = Math.floor(T) + easeTick(T - Math.floor(T));
      const secA = (tick / 60) * TAU;
      const d = new Date();
      const mins = d.getMinutes() + d.getSeconds() / 60;
      const hrs = (d.getHours() % 12) + mins / 60;
      const minA = (mins / 60) * TAU;
      const hrA = (hrs / 12) * TAU;

      lens.k = kitSmooth(lens.k, lens.big ? 1 : 0, 7, dt);
      const e = lens.k * lens.k * (3 - 2 * lens.k);
      const r = kitLerp(L.r0, L.r1, e);
      let tx: number;
      let ty: number;
      if (p.inside) {
        tx = p.x;
        ty = p.y;
      } else {
        tx = cx + Math.cos(t * 0.35) * Rd * 0.45;
        ty = cy + Math.sin(t * 0.47) * Rd * 0.4;
      }
      lens.x = kitSmooth(lens.x, tx, p.inside ? 16 : 2.5, dt);
      lens.y = kitSmooth(lens.y, ty, p.inside ? 16 : 2.5, dt);

      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(watch.c, 0, 0, W, H);
      drawHands(ctx, hrA, minA, secA, false);
      ctx.drawImage(glare.c, 0, 0, W, H);

      lensShadow(ctx, lens.x, lens.y, r, dpr);
      ctx.save();
      ctx.beginPath();
      ctx.arc(lens.x, lens.y, r, 0, TAU);
      ctx.clip();
      const M = 1.05;
      ctx.translate(lens.x, lens.y);
      ctx.scale(M, M);
      ctx.translate(-lens.x, -lens.y);
      ctx.drawImage(bp.c, 0, 0, W, H);
      drawMovement(T, secA);
      drawHands(ctx, hrA, minA, secA, true);
      ctx.restore();
      loupeRim(lens.x, lens.y, r);
    },
  };
}

export default WatchMovement;
