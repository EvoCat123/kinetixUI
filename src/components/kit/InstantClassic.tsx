"use client";

/**
 * InstantClassic — An instant camera whose photos slide out blank and develop; shake one to hurry it.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#polaroid-develop
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitLerp, kitMix, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const instantClassicColors = {
  /** The table the camera sits on. */
  backdrop: "#e7c8b3",
  /** The camera's body. */
  body: "#fdfaf4",
  /** The camera's dark band, lens ring and photo slot. */
  trim: "#24212a",
  /** The photos' white frames. */
  paper: "#f8f5ef",
  /** The shutter button. */
  button: "#e2372f",
};
export type InstantClassicColors = typeof instantClassicColors;

export interface InstantClassicProps {
  /** Change any of its colours; the rest keep their defaults (see instantClassicColors). */
  colors?: Partial<InstantClassicColors>;
  /** Extra class names for the wrapper. */
  className?: string;
  /** Extra styles for the wrapper (it fills its parent by default). */
  style?: CSSProperties;
}

export function InstantClassic({ colors, className, style }: InstantClassicProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...instantClassicColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as InstantClassicColors;
    return kitMount(el, (kit) => instantClassic(kit, c));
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

/* ------------------------------------------------------------------ painting kit */

type Stops = [number, string][];
type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

const mk = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
const ctx2d = (c: HTMLCanvasElement): Ctx => {
  const x = c.getContext("2d");
  if (!x) throw new Error("kinetixUI: no 2D canvas");
  return x;
};
const lin = (x: Ctx, x0: number, y0: number, x1: number, y1: number, stops: Stops) => {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
const rad = (x: Ctx, cx: number, cy: number, r: number, stops: Stops) => {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
const rr = (x: Ctx, X: number, Y: number, W: number, H: number, R: number) => {
  x.beginPath();
  x.moveTo(X + R, Y);
  x.arcTo(X + W, Y, X + W, Y + H, R);
  x.arcTo(X + W, Y + H, X, Y + H, R);
  x.arcTo(X, Y + H, X, Y, R);
  x.arcTo(X, Y, X + W, Y, R);
  x.closePath();
};
/** Two colours multiplied, like a surface of colour `a` under light of colour `b`. Never lighter than either. */
const mul = (a: string, b: string) => {
  const x = kitRgb(a),
    y = kitRgb(b);
  return kitHex((x[0] * y[0]) / 255, (x[1] * y[1]) / 255, (x[2] * y[2]) / 255);
};
/** Each channel times k: brighter without washing toward white. */
const boost = (hex: string, k: number) => {
  const [r, g, b] = kitRgb(hex);
  return kitHex(r * k, g * k, b * k);
};
/** Darker and richer, the way a colour deepens in shadow: each channel raised to a power, then scaled. */
const deepen = (hex: string, power: number, k: number) => {
  const [r, g, b] = kitRgb(hex);
  const f = (v: number) => Math.pow(v / 255, power) * k * 255;
  return kitHex(f(r), f(g), f(b));
};
/** Rough brightness, 0..1. */
const luma = (hex: string) => {
  const [r, g, b] = kitRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
const easeOut = (t: number) => 1 - Math.pow(1 - kitClamp(t), 3);
const easeInOut = (t: number) => {
  t = kitClamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

/** fbm value noise, 0..1 */
function noise(w: number, h: number, seed: number, base = 3, oct = 5): Float32Array {
  const rnd = kitRand(seed);
  const out = new Float32Array(w * h);
  let amp = 0.5,
    tot = 0;
  for (let o = 0; o < oct; o++) {
    const gx = Math.max(2, Math.round(base * 2 ** o)) + 1;
    const gy = Math.max(2, Math.round((base * 2 ** o * h) / w)) + 1;
    const g = new Float32Array(gx * gy).map(() => rnd());
    for (let y = 0; y < h; y++) {
      const fy = (y / Math.max(1, h - 1)) * (gy - 1),
        iy = Math.min(gy - 2, fy | 0),
        ty = fy - iy,
        sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = (x / Math.max(1, w - 1)) * (gx - 1),
          ix = Math.min(gx - 2, fx | 0),
          tx = fx - ix,
          sx = tx * tx * (3 - 2 * tx);
        const a = g[iy * gx + ix],
          b = g[iy * gx + ix + 1],
          c = g[(iy + 1) * gx + ix],
          d = g[(iy + 1) * gx + ix + 1];
        out[y * w + x] += amp * ((a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy);
      }
    }
    tot += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
/** soft cloud layer: one colour, alpha from thresholded noise; draw it scaled up */
function cloudLayer(w: number, h: number, seed: number, rgb: [number, number, number], lo: number, hi: number, maxA: number, base = 3) {
  const n = noise(w, h, seed, base, 5);
  const c = mk(w, h),
    x = ctx2d(c),
    img = x.createImageData(w, h);
  for (let i = 0; i < n.length; i++) {
    const t = kitClamp((n[i] - lo) / (hi - lo));
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = t * t * (3 - 2 * t) * maxA * 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
function ridge(rnd: () => number, n: number, ys: number[], disp: number, rough: number): number[] {
  let arr = ys.slice();
  for (let k = 0; k < n; k++) {
    const nx: number[] = [];
    for (let i = 0; i < arr.length - 1; i++) nx.push(arr[i], (arr[i] + arr[i + 1]) / 2 + (rnd() - 0.5) * disp);
    nx.push(arr[arr.length - 1]);
    arr = nx;
    disp *= rough;
  }
  return arr;
}
function ridgePath(x: Ctx, arr: number[], X0: number, X1: number, bottom: number) {
  x.beginPath();
  x.moveTo(X0, bottom);
  arr.forEach((y, i) => x.lineTo(X0 + (i / (arr.length - 1)) * (X1 - X0), y));
  x.lineTo(X1, bottom);
  x.closePath();
}
function pine(x: Ctx, px: number, py: number, h: number, col: string) {
  const w = h * 0.36;
  x.fillStyle = col;
  x.beginPath();
  for (let k = 0; k < 4; k++) {
    const ty = py - h + k * h * 0.2;
    const by = ty + h * 0.4;
    const ww = w * (0.42 + k * 0.2);
    x.moveTo(px, ty);
    x.lineTo(px + ww / 2, by);
    x.lineTo(px - ww / 2, by);
    x.closePath();
  }
  x.fill();
  x.fillRect(px - h * 0.025, py - h * 0.14, h * 0.05, h * 0.14);
}
const qpt = (a: Pt, c: Pt, b: Pt, t: number): Pt => [
  (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
  (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
];
function palm(x: Ctx, base: Pt, top: Pt, S: number, col: string, seed: number) {
  const r = kitRand(seed);
  const ctrl: Pt = [kitLerp(base[0], top[0], 0.15) + (top[0] - base[0]) * 0.1, kitLerp(base[1], top[1], 0.55)];
  const L: Pt[] = [],
    R: Pt[] = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = qpt(base, ctrl, top, t);
    const p2 = qpt(base, ctrl, top, Math.min(1, t + 0.01));
    let tx = p2[0] - p[0],
      ty = p2[1] - p[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const w = kitLerp(S * 0.034, S * 0.014, t) * (1 + 0.12 * Math.sin(t * 60));
    L.push([p[0] - ty * w, p[1] + tx * w]);
    R.push([p[0] + ty * w, p[1] - tx * w]);
  }
  x.fillStyle = col;
  x.beginPath();
  L.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  for (let i = R.length - 1; i >= 0; i--) x.lineTo(R[i][0], R[i][1]);
  x.closePath();
  x.fill();
  // fronds
  const fronds: Pt[] = [
    [-2.95, 1.0],
    [-2.5, 1.08],
    [-2.0, 0.92],
    [-1.55, 0.7],
    [-1.15, 0.95],
    [-0.6, 1.05],
    [-0.15, 0.98],
    [0.25, 0.8],
    [-1.8, 0.6],
  ];
  x.strokeStyle = col;
  x.lineCap = "round";
  for (const [ang, lf] of fronds) {
    const a = ang + (r() - 0.5) * 0.2;
    const len = S * 0.26 * lf;
    const tip: Pt = [top[0] + Math.cos(a) * len, top[1] + Math.sin(a) * len + len * 0.42];
    const c: Pt = [top[0] + Math.cos(a) * len * 0.6, top[1] + Math.sin(a) * len * 0.6 - len * 0.12];
    x.lineWidth = S * 0.008;
    x.beginPath();
    x.moveTo(top[0], top[1]);
    x.quadraticCurveTo(c[0], c[1], tip[0], tip[1]);
    x.stroke();
    const M = 26;
    for (let j = 1; j < M; j++) {
      const t = j / M;
      const p = qpt(top, c, tip, t);
      const p2 = qpt(top, c, tip, Math.min(1, t + 0.02));
      let tx = p2[0] - p[0],
        ty = p2[1] - p[1];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l;
      ty /= l;
      const leaf = len * 0.24 * Math.sin(Math.PI * (0.12 + t * 0.85)) * (0.85 + r() * 0.3);
      for (const side of [-1, 1]) {
        let dx = tx * 0.55 - ty * side,
          dy = ty * 0.55 + tx * side + 0.55;
        const dl = Math.hypot(dx, dy) || 1;
        dx /= dl;
        dy /= dl;
        x.lineWidth = S * (0.006 - t * 0.003);
        x.beginPath();
        x.moveTo(p[0], p[1]);
        x.quadraticCurveTo(p[0] + dx * leaf * 0.6, p[1] + dy * leaf * 0.4, p[0] + dx * leaf, p[1] + dy * leaf);
        x.stroke();
      }
    }
  }
  x.fillStyle = col;
  for (let k = 0; k < 3; k++) {
    x.beginPath();
    x.arc(top[0] + (k - 1) * S * 0.012, top[1] + S * 0.012 + (k % 2) * S * 0.008, S * 0.011, 0, 7);
    x.fill();
  }
}

/* ------------------------------------------------------------------ colour scenes (square) */

function paintBeach(S: number) {
  const c = mk(S, S),
    x = ctx2d(c),
    r = kitRand(11),
    hz = S * 0.6;
  x.fillStyle = lin(x, 0, 0, 0, hz, [
    [0, "#1b1a44"],
    [0.3, "#4a2a68"],
    [0.58, "#b6466c"],
    [0.82, "#f27c52"],
    [1, "#ffcb85"],
  ]);
  x.fillRect(0, 0, S, hz);
  x.drawImage(cloudLayer(200, 60, 4, [255, 168, 150], 0.55, 0.85, 0.5, 4), 0, S * 0.1, S, S * 0.28);
  for (let i = 0; i < 10; i++) {
    x.fillStyle = `rgba(255,${(150 + r() * 70) | 0},${(130 + r() * 50) | 0},${0.12 + r() * 0.2})`;
    x.beginPath();
    x.ellipse(S * r(), S * (0.12 + r() * 0.38), S * (0.1 + r() * 0.24), S * (0.005 + r() * 0.01), 0, 0, 7);
    x.fill();
  }
  const sx = S * 0.6,
    sy = hz - S * 0.075,
    sr = S * 0.068;
  x.fillStyle = rad(x, sx, sy, S * 0.5, [
    [0, "rgba(255,220,160,0.8)"],
    [0.22, "rgba(255,150,100,0.28)"],
    [1, "rgba(255,120,90,0)"],
  ]);
  x.fillRect(0, 0, S, hz);
  x.fillStyle = rad(x, sx, sy - sr * 0.3, sr * 1.05, [
    [0, "#fffbe6"],
    [0.65, "#ffd77e"],
    [1, "#ffaa5c"],
  ]);
  x.beginPath();
  x.arc(sx, sy, sr, 0, 7);
  x.fill();
  // sea
  x.fillStyle = lin(x, 0, hz, 0, S * 0.8, [
    [0, "#a35a80"],
    [0.3, "#5e3468"],
    [1, "#2b1c46"],
  ]);
  x.fillRect(0, hz, S, S * 0.22);
  x.fillStyle = lin(x, 0, hz - 5, 0, hz + 14, [
    [0, "rgba(255,210,160,0)"],
    [0.45, "rgba(255,210,160,0.45)"],
    [1, "rgba(255,210,160,0)"],
  ]);
  x.fillRect(0, hz - 5, S, 19);
  for (let i = 0; i < 90; i++) {
    const t = i / 90;
    const yy = hz + 2 + Math.pow(t, 1.35) * S * 0.2;
    const ww = S * (0.012 + r() * 0.06) * (0.6 + t * 1.8);
    const xx = sx + (r() - 0.5) * S * 0.05 * (1 + t * 3);
    x.fillStyle = `rgba(255,${(195 + r() * 50) | 0},140,${(1 - t) * 0.65 + 0.1})`;
    x.fillRect(xx - ww / 2, yy, ww, 1 + t * 2.4);
  }
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(255,190,200,${0.04 + r() * 0.06})`;
    const yy = hz + Math.pow(r(), 1.3) * S * 0.2;
    x.fillRect(r() * S, yy, S * (0.04 + r() * 0.12), 1.2);
  }
  // shore + sand
  const s0 = S * 0.79;
  x.fillStyle = lin(x, 0, s0, 0, S, [
    [0, "#6a3a52"],
    [1, "#24142a"],
  ]);
  x.beginPath();
  x.moveTo(0, s0 + 8);
  x.bezierCurveTo(S * 0.3, s0 - 4, S * 0.6, s0 + 14, S, s0 + 2);
  x.lineTo(S, S);
  x.lineTo(0, S);
  x.closePath();
  x.fill();
  x.strokeStyle = "rgba(255,225,215,0.55)";
  x.lineWidth = S * 0.004;
  x.beginPath();
  x.moveTo(0, s0 + 6);
  x.bezierCurveTo(S * 0.3, s0 - 6, S * 0.6, s0 + 12, S, s0);
  x.stroke();
  x.fillStyle = rad(x, sx, s0 + S * 0.05, S * 0.22, [
    [0, "rgba(255,180,120,0.35)"],
    [1, "rgba(255,180,120,0)"],
  ]);
  x.fillRect(0, s0, S, S * 0.21);
  palm(x, [S * 0.06, S * 1.04], [S * 0.24, S * 0.34], S, "#180f22", 3);
  palm(x, [S * 1.0, S * 1.04], [S * 0.84, S * 0.46], S * 0.8, "#1c1126", 8);
  x.strokeStyle = "#2a1730";
  x.lineWidth = S * 0.004;
  for (let i = 0; i < 4; i++) {
    const bx = S * (0.42 + i * 0.05 + r() * 0.03),
      by = S * (0.22 + r() * 0.08),
      bs = S * (0.012 + r() * 0.008);
    x.beginPath();
    x.moveTo(bx - bs, by - bs * 0.4);
    x.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.7, bx, by);
    x.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.7, bx + bs, by - bs * 0.4);
    x.stroke();
  }
  return c;
}

function paintField(S: number) {
  const c = mk(S, S),
    x = ctx2d(c),
    r = kitRand(21),
    hz = S * 0.5;
  x.fillStyle = lin(x, 0, 0, 0, hz, [
    [0, "#2b68c0"],
    [0.55, "#7db6ea"],
    [1, "#dcefF7"],
  ]);
  x.fillRect(0, 0, S, hz + 2);
  x.fillStyle = rad(x, S * 0.84, S * 0.1, S * 0.55, [
    [0, "rgba(255,255,240,1)"],
    [0.08, "rgba(255,252,225,0.7)"],
    [0.35, "rgba(255,250,220,0.18)"],
    [1, "rgba(255,250,220,0)"],
  ]);
  x.fillRect(0, 0, S, hz);
  x.drawImage(cloudLayer(180, 70, 5, [170, 190, 215], 0.5, 0.74, 0.7, 3), 0, S * 0.07, S, S * 0.32);
  x.drawImage(cloudLayer(180, 70, 5, [255, 255, 255], 0.53, 0.72, 0.97, 3), 0, S * 0.055, S, S * 0.32);
  const far = ridge(r, 6, [hz * 0.95, hz * 0.85, hz * 0.92, hz * 0.83, hz * 0.95], S * 0.05, 0.5);
  ridgePath(x, far, 0, S, S);
  x.fillStyle = "#7fa6bd";
  x.fill();
  const mid = ridge(r, 6, [hz * 1.0, hz * 0.95, hz * 0.99, hz * 0.94, hz * 1.02], S * 0.03, 0.5);
  ridgePath(x, mid, 0, S, S);
  x.fillStyle = "#6c9a55";
  x.fill();
  for (let i = 0; i < 9; i++) {
    const tx = S * r(),
      ty = hz * (0.96 + r() * 0.03);
    x.fillStyle = "#3f6c3a";
    x.beginPath();
    x.ellipse(tx, ty, S * (0.012 + r() * 0.012), S * (0.016 + r() * 0.01), 0, 0, 7);
    x.fill();
  }
  x.fillStyle = lin(x, 0, hz, 0, S, [
    [0, "#77a845"],
    [0.35, "#4f8b2b"],
    [1, "#285617"],
  ]);
  x.fillRect(0, hz + S * 0.02, S, S);
  x.fillStyle = lin(x, 0, hz - 10, 0, hz + S * 0.08, [
    [0, "rgba(235,245,250,0)"],
    [0.5, "rgba(235,245,250,0.35)"],
    [1, "rgba(235,245,250,0)"],
  ]);
  x.fillRect(0, hz - 10, S, S * 0.1);
  const fl: [number, number, number][] = [];
  for (let i = 0; i < 1700; i++) {
    const t = Math.pow(r(), 1.25);
    const y = hz + S * 0.025 + (S - hz) * t;
    fl.push([r() * S, y, t]);
  }
  fl.sort((a, b) => a[1] - b[1]);
  for (const [fx, fy, t] of fl) {
    const s = kitLerp(0.6, 13, Math.pow(t, 2.1));
    const k = r();
    const col = k < 0.58 ? (r() < 0.5 ? "#e5352a" : "#f04a2c") : k < 0.82 ? "#ffd43c" : k < 0.93 ? "#fff6ea" : "#9a63da";
    if (s > 3.5) {
      x.strokeStyle = "rgba(40,90,25,0.9)";
      x.lineWidth = Math.max(1, s * 0.12);
      x.beginPath();
      x.moveTo(fx, fy);
      x.quadraticCurveTo(fx + s * 0.2, fy + s * 1.3, fx - s * 0.1, fy + s * 2.6);
      x.stroke();
    }
    x.fillStyle = col;
    x.beginPath();
    x.ellipse(fx, fy, s * 0.55, s * 0.4, 0, 0, 7);
    x.fill();
    if (s > 3) {
      x.fillStyle = "rgba(255,255,255,0.25)";
      x.beginPath();
      x.ellipse(fx - s * 0.12, fy - s * 0.12, s * 0.22, s * 0.12, -0.4, 0, 7);
      x.fill();
      if (k < 0.58) {
        x.fillStyle = "#2a1610";
        x.beginPath();
        x.arc(fx, fy, s * 0.13, 0, 7);
        x.fill();
      }
    }
  }
  x.strokeStyle = "rgba(30,70,20,0.75)";
  for (let i = 0; i < 260; i++) {
    const gx = r() * S,
      gy = S * (0.86 + r() * 0.16),
      gh = S * (0.03 + r() * 0.06);
    x.lineWidth = 1 + r() * 1.5;
    x.beginPath();
    x.moveTo(gx, gy);
    x.quadraticCurveTo(gx + (r() - 0.5) * gh * 0.5, gy - gh * 0.6, gx + (r() - 0.5) * gh * 0.6, gy - gh);
    x.stroke();
  }
  return c;
}

function paintLake(S: number) {
  const c = mk(S, S),
    x = ctx2d(c),
    r = kitRand(7),
    hz = Math.round(S * 0.56);
  const up = mk(S, hz),
    u = ctx2d(up);
  u.fillStyle = lin(u, 0, 0, 0, hz, [
    [0, "#27386c"],
    [0.42, "#8a83b8"],
    [0.74, "#f0a99f"],
    [1, "#ffd8a8"],
  ]);
  u.fillRect(0, 0, S, hz);
  u.fillStyle = rad(u, S * 0.33, hz * 0.9, S * 0.55, [
    [0, "rgba(255,230,175,0.95)"],
    [0.3, "rgba(255,185,150,0.28)"],
    [1, "rgba(255,170,150,0)"],
  ]);
  u.fillRect(0, 0, S, hz);
  u.drawImage(cloudLayer(160, 50, 3, [255, 210, 205], 0.52, 0.8, 0.55, 4), 0, hz * 0.06, S, hz * 0.42);
  const far = ridge(r, 7, [hz * 0.72, hz * 0.34, hz * 0.16, hz * 0.42, hz * 0.6], hz * 0.2, 0.52);
  ridgePath(u, far, 0, S, hz);
  u.fillStyle = lin(u, 0, hz * 0.15, 0, hz, [
    [0, "#9094bd"],
    [1, "#5d608c"],
  ]);
  u.fill();
  u.save();
  ridgePath(u, far, 0, S, hz);
  u.clip();
  u.fillStyle = lin(u, 0, hz * 0.14, 0, hz * 0.5, [
    [0, "rgba(255,240,240,0.95)"],
    [0.6, "rgba(255,225,225,0.55)"],
    [1, "rgba(255,225,225,0)"],
  ]);
  u.fillRect(0, 0, S, hz);
  u.strokeStyle = "rgba(70,72,110,0.35)";
  for (let i = 0; i < 70; i++) {
    const gx = r() * S,
      gy = hz * (0.2 + r() * 0.25);
    u.lineWidth = 1 + r() * 2;
    u.beginPath();
    u.moveTo(gx, gy);
    u.lineTo(gx + (r() - 0.5) * S * 0.03, gy + hz * (0.08 + r() * 0.15));
    u.stroke();
  }
  // shadow side of the range
  u.fillStyle = "rgba(40,40,90,0.28)";
  u.beginPath();
  u.moveTo(S * 0.38, hz * 0.16);
  u.lineTo(S, hz * 0.3);
  u.lineTo(S, hz);
  u.lineTo(S * 0.55, hz);
  u.closePath();
  u.fill();
  u.restore();
  const mid = ridge(r, 7, [hz * 0.8, hz * 0.62, hz * 0.72, hz * 0.58, hz * 0.84], hz * 0.12, 0.55);
  ridgePath(u, mid, 0, S, hz);
  u.fillStyle = lin(u, 0, hz * 0.55, 0, hz, [
    [0, "#4d5182"],
    [1, "#343862"],
  ]);
  u.fill();
  u.fillStyle = lin(u, 0, hz * 0.7, 0, hz, [
    [0, "rgba(255,215,205,0)"],
    [1, "rgba(255,215,205,0.5)"],
  ]);
  u.fillRect(0, hz * 0.7, S, hz * 0.3);
  for (let i = 0; i < 80; i++) pine(u, r() * S, hz + 1, S * (0.03 + Math.pow(r(), 2) * 0.08), "#1d2346");
  x.drawImage(up, 0, 0);
  x.save();
  x.translate(0, hz * 2);
  x.scale(1, -1);
  x.globalAlpha = 0.72;
  x.drawImage(up, 0, 0);
  x.restore();
  x.fillStyle = lin(x, 0, hz, 0, S, [
    [0, "rgba(30,36,80,0.2)"],
    [1, "rgba(14,18,44,0.85)"],
  ]);
  x.fillRect(0, hz, S, S - hz);
  for (let i = 0; i < 110; i++) {
    const yy = hz + 3 + Math.pow(r(), 1.5) * (S - hz);
    const ww = S * (0.03 + r() * 0.2);
    x.fillStyle = `rgba(255,222,212,${0.04 + r() * 0.12})`;
    x.fillRect(r() * S - ww / 2, yy, ww, 1 + r() * 1.6);
  }
  x.fillStyle = "#171c3a";
  x.fillRect(0, hz - 1, S, 2.5);
  return c;
}

const INSTANT_SCENES: { paint: (S: number) => HTMLCanvasElement; caption: string }[] = [
  { paint: paintBeach, caption: "golden hour" },
  { paint: paintField, caption: "poppies in june" },
  { paint: paintLake, caption: "first light at the lake" },
];

/* ------------------------------------------------------------------ the developer (WebGL) */

const DEV_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uDev, uTime, uSeed;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+1.),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){
  vec2 uv = vUv;
  vec3 c = texture2D(uTex, uv).rgb;
  float lum = dot(c, vec3(.299,.587,.114));
  float blot = fbm(uv*3.1 + uSeed);
  float edge = min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  float edgeTerm = (1. - smoothstep(0., .22, edge)) * .14;
  float d = clamp(uDev*1.32 - .16 + (blot-.5)*.62*(1.-uDev*.55) + edgeTerm*(1.-uDev), 0., 1.);
  float d1 = smoothstep(0., .42, d);
  float d2 = smoothstep(.3, .78, d);
  float d3 = smoothstep(.62, 1., d);
  vec3 murk = vec3(.12,.17,.2) + vec3(.03,.05,.06)*fbm(uv*9.+uSeed*.3);
  vec3 ghost = murk + vec3(.09,.17,.19)*lum*d1*1.4;
  vec3 sepia = mix(vec3(.24,.22,.21), vec3(.86,.73,.56), lum);
  sepia = mix(vec3(.48,.45,.42), sepia, .7);
  vec3 full = c*vec3(1.05,1.,.92);
  full = mix(vec3(lum), full, 1.08);
  full = (full-.5)*1.06+.5;
  vec3 col = mix(ghost, sepia, d2);
  col = mix(col, full, d3);
  col += vec3(.05,.1,.11)*(1.-d3)*(blot-.4)*.5;
  float vig = (1.-smoothstep(.25, .95, length(uv-.5)));
  col *= mix(.8, 1., vig);
  col += (h(uv*vec2(913.,577.)+fract(uTime*7.))-.5)*.035;
  gl_FragColor = vec4(clamp(col,0.,1.),1.);
}`;

/* ------------------------------------------------------------------ the component */

interface Photo {
  scene: number;
  phase: "eject" | "fly" | "rest";
  t: number;
  x: number;
  y: number;
  /** Angle, angular velocity and scale. */
  a: number;
  av: number;
  s: number;
  restA: number;
  toX: number;
  toY: number;
  /** Where the fly to the table starts. */
  fx: number;
  fy: number;
  /** Development and caption progress, 0..1. */
  dev: number;
  cap: number;
  /** Smoothed drag velocity. */
  vxs: number;
  vys: number;
  shake: number;
  lift: number;
  seed: number;
  cache: HTMLCanvasElement | null;
  lastMove: number;
}

interface Layout {
  S: number;
  camX: number;
  camY: number;
  PW: number;
  PH: number;
  restX: number;
  restY: number;
  wide: boolean;
  m: number;
  IMG: number;
  bh: number;
  slotY: number;
  ejectScale: number;
  imgPx: number;
}

interface Drag {
  p: Photo;
  ox: number;
  oy: number;
  lx: number;
  ly: number;
  lt: number;
}

function instantClassic(kit: Kit, pal: InstantClassicColors): KitApi {
  const { stage } = kit;
  // Each part's shades come from its colour. The table's light scales with how light the table is, so a dark
  // table doesn't get a grey haze; shadows on it are the table's own colour, deepened. The rainbow stripe, the
  // glass and the photos themselves stay as they are.
  const lit = kitClamp(luma(pal.backdrop) * 1.25);
  const tableShadow = (k: number) => deepen(pal.backdrop, 5, k);
  const photoShadow = tableShadow(0.565),
    groundShadow = tableShadow(0.72),
    bodyShadow = tableShadow(0.65),
    lensShadow = tableShadow(0.255);
  // The hints are written on the table: dark ink on a light table, light ink on a dark one.
  const hintInk = luma(pal.backdrop) > 0.5 ? kitMix(pal.backdrop, "#4b0e00", 0.7) : kitMix(pal.backdrop, "#fffaf2", 0.85);
  const bodyLow = mul(pal.body, "#ece4d7"),
    bodyShade = kitAlpha(mul(pal.body, "#7a5234"), 0.12),
    buttonRing = mul(pal.body, "#d1c7ba"),
    badgeInk = luma(pal.body) > 0.45 ? mul(pal.body, "#9b8f80") : kitShade(pal.body, 0.4);
  const paperLow = kitAlpha(mul(pal.paper, "#e4dbcd"), 0.4),
    captionInk = luma(pal.paper) > 0.5 ? "#38324e" : "#f4efe6";
  const buttonHi = kitShade(boost(pal.button, 1.15), 0.28),
    buttonLow = deepen(pal.button, 1.18, 0.82),
    buttonPulse = kitShade(pal.button, 0.04);
  // The hand-written caption and hints use Caveat.
  kit.css(
    "instant-classic-font",
    "@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&display=swap');"
  );
  // The canvas is redrawn every frame, so it only has to make sure the font loads. The stylesheet arrives
  // asynchronously, so ask again until the face exists.
  const loadCaveat = (tries: number) => {
    document.fonts?.load('700 24px "Caveat"').then(
      (faces) => {
        if (!faces.length && tries > 0) kit.timeout(() => loadCaveat(tries - 1), 150);
      },
      () => undefined
    );
  };
  loadCaveat(40);

  const view = kit.canvas2d();
  const ctx = view.ctx;
  const L: Layout = {
    S: 1,
    camX: 0,
    camY: 0,
    PW: 1,
    PH: 1,
    restX: 0,
    restY: 0,
    wide: true,
    m: 0,
    IMG: 1,
    bh: 1,
    slotY: 0,
    ejectScale: 1,
    imgPx: 8,
  };
  let W = 1,
    H = 1,
    dpr = 1;

  // developer (WebGL) for the image area
  const glc = mk(2, 2);
  const gl = glc.getContext("webgl", { premultipliedAlpha: false, antialias: false }) as WebGLRenderingContext | null;
  const prog = gl ? kit.quad(gl, DEV_FRAG) : null;
  const scenes: (HTMLCanvasElement | null)[] = INSTANT_SCENES.map(() => null);
  const texs: (WebGLTexture | null)[] = INSTANT_SCENES.map(() => null);
  const SCENE_PX = 720;
  const sceneCanvas = (i: number): HTMLCanvasElement => {
    const have = scenes[i];
    if (have) return have;
    const made = INSTANT_SCENES[i].paint(SCENE_PX);
    scenes[i] = made;
    return made;
  };
  const sceneTex = (g: WebGLRenderingContext, i: number) => {
    const have = texs[i];
    if (have) return have;
    const t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, sceneCanvas(i));
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    texs[i] = t;
    return t;
  };
  sceneCanvas(0);
  kit.timeout(() => sceneCanvas(1), 400);
  kit.timeout(() => sceneCanvas(2), 800);

  let photos: Photo[] = [];
  let bg: CanvasGradient | string = pal.backdrop;
  let grain: CanvasPattern | null = null;
  const grainTile = (() => {
    const c = mk(160, 160),
      x = ctx2d(c),
      img = x.createImageData(160, 160),
      r = kitRand(99);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = r() * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 14;
    }
    x.putImageData(img, 0, 0);
    return c;
  })();

  view.onResize((v) => {
    W = v.w;
    H = v.h;
    dpr = v.dpr;
    const wide = W >= 520;
    if (wide) {
      L.S = Math.min(W * 0.37, H * 0.5);
      L.camX = W * 0.29;
      L.camY = H * 0.6;
      L.PW = Math.min(W * 0.31, (H * 0.6) / 1.2);
      L.restX = W * 0.7;
      L.restY = H * 0.47;
    } else {
      L.S = Math.min(W * 0.5, H * 0.32);
      L.camX = W * 0.5;
      L.camY = H * 0.76;
      L.PW = Math.min(W * 0.46, (H * 0.48) / 1.2);
      L.restX = W * 0.5;
      L.restY = H * 0.33;
    }
    L.wide = wide;
    L.m = L.PW * 0.06;
    L.IMG = L.PW - 2 * L.m;
    L.PH = L.m + L.IMG + L.PW * 0.24;
    L.bh = L.S * 0.78;
    L.slotY = L.camY - L.bh / 2 - L.S * 0.012;
    L.ejectScale = (L.S * 0.56) / L.PW;
    L.imgPx = Math.max(8, Math.round(L.IMG * dpr * 1.05));
    if (gl && (glc.width !== L.imgPx || glc.height !== L.imgPx)) {
      glc.width = glc.height = L.imgPx;
    }
    const g = ctx.createRadialGradient(W * 0.5, H * 0.38, 0, W * 0.5, H * 0.45, Math.hypot(W, H) * 0.62);
    g.addColorStop(0, kitShade(pal.backdrop, 0.5 * lit));
    g.addColorStop(0.6, pal.backdrop);
    g.addColorStop(1, deepen(pal.backdrop, 1.6, 0.95));
    bg = g;
    grain = ctx.createPattern(grainTile, "repeat");
    photos.forEach((p) => {
      p.cache = null;
      if (p.phase === "rest") {
        p.x = kitClamp(p.x, 20, W - 20);
        p.y = kitClamp(p.y, 20, H - 20);
      }
    });
  });

  let sceneIdx = 0;
  let press = 0,
    flash = 0,
    flashWin = 0,
    time = 0,
    dragged = false,
    shots = 0;
  let drag: Drag | null = null;

  function shoot() {
    if (photos.some((p) => p.phase === "eject")) return;
    press = 1;
    flash = 1;
    flashWin = 1;
    shots++;
    const jitter = kitRand(shots * 31 + 7);
    photos.push({
      scene: sceneIdx,
      phase: "eject",
      t: 0,
      x: L.camX,
      y: L.slotY,
      a: 0,
      av: 0,
      s: L.ejectScale,
      restA: (jitter() - 0.5) * 0.18,
      toX: L.restX + (jitter() - 0.5) * L.PW * 0.25,
      toY: L.restY + (jitter() - 0.5) * L.PH * 0.12,
      fx: 0,
      fy: 0,
      dev: 0,
      cap: 0,
      vxs: 0,
      vys: 0,
      shake: 0,
      lift: 0,
      seed: jitter() * 50,
      cache: null,
      lastMove: 0,
    });
    sceneIdx = (sceneIdx + 1) % INSTANT_SCENES.length;
    if (photos.length > 3) photos.shift();
  }

  const toLocal = (p: Photo, px: number, py: number): Pt => {
    const dx = px - p.x,
      dy = py - p.y,
      c = Math.cos(-p.a),
      s = Math.sin(-p.a);
    return [(dx * c - dy * s) / p.s, (dx * s + dy * c) / p.s];
  };
  const hitPhoto = (p: Photo, px: number, py: number) => {
    const [lx, ly] = toLocal(p, px, py);
    return Math.abs(lx) <= L.PW / 2 + 4 && Math.abs(ly) <= L.PH / 2 + 4;
  };
  const hitCamera = (px: number, py: number) =>
    Math.abs(px - L.camX) < L.S / 2 + 6 && Math.abs(py - L.camY) < L.bh / 2 + 8;
  const rel = (e: PointerEvent): Pt => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    const [px, py] = rel(e);
    for (let i = photos.length - 1; i >= 0; i--) {
      const p = photos[i];
      if (p.phase === "rest" && hitPhoto(p, px, py)) {
        drag = { p, ox: px - p.x, oy: py - p.y, lx: px, ly: py, lt: performance.now() };
        photos.splice(i, 1);
        photos.push(p);
        dragged = true;
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {
          // capture isn't available for this pointer
        }
        stage.style.cursor = "grabbing";
        return;
      }
    }
    if (hitCamera(px, py)) shoot();
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    const [px, py] = rel(e);
    if (drag) {
      const now = performance.now();
      const dtm = Math.max(8, now - drag.lt) / 1000;
      const p = drag.p;
      p.x = kitClamp(px - drag.ox, L.PW * 0.15, W - L.PW * 0.15);
      p.y = kitClamp(py - drag.oy, L.PH * 0.15, H - L.PH * 0.15);
      const vx = (px - drag.lx) / dtm,
        vy = (py - drag.ly) / dtm;
      p.vxs = kitLerp(p.vxs, vx, 0.45);
      p.vys = kitLerp(p.vys, vy, 0.45);
      p.lastMove = now;
      drag.lx = px;
      drag.ly = py;
      drag.lt = now;
      return;
    }
    let cur = "default";
    if (photos.some((p) => p.phase === "rest" && hitPhoto(p, px, py))) cur = "grab";
    else if (hitCamera(px, py)) cur = "pointer";
    stage.style.cursor = cur;
  });
  const end = () => {
    if (drag) drag = null;
    stage.style.cursor = "default";
  };
  kit.on(stage, "pointerup", end);
  kit.on(stage, "pointercancel", end);
  kit.cleanup(() => (stage.style.cursor = ""));

  /** The photo's picture as it stands: [source canvas, sx, sy, sw, sh]. */
  function renderImage(p: Photo): [HTMLCanvasElement, number, number, number, number] {
    if (p.cache) return [p.cache, 0, 0, p.cache.width, p.cache.height];
    const sc = sceneCanvas(p.scene);
    if (!gl || !prog) {
      const c = mk(L.imgPx, L.imgPx),
        x = ctx2d(c);
      x.fillStyle = "#1f2b31";
      x.fillRect(0, 0, c.width, c.height);
      x.globalAlpha = easeInOut(p.dev);
      x.drawImage(sc, 0, 0, c.width, c.height);
      return [c, 0, 0, c.width, c.height];
    }
    gl.viewport(0, 0, glc.width, glc.height);
    gl.useProgram(prog.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex(gl, p.scene));
    gl.uniform1i(prog.u("uTex"), 0);
    gl.uniform1f(prog.u("uDev"), p.dev);
    gl.uniform1f(prog.u("uTime"), p.dev >= 1 ? 0 : time);
    gl.uniform1f(prog.u("uSeed"), p.seed);
    prog.draw();
    if (p.dev >= 1 && p.cap >= 1) {
      const c = mk(glc.width, glc.height);
      ctx2d(c).drawImage(glc, 0, 0);
      p.cache = c;
      return [c, 0, 0, c.width, c.height];
    }
    return [glc, 0, 0, glc.width, glc.height];
  }

  function drawPhoto(p: Photo) {
    const [src, sx, sy, sw, sh] = renderImage(p);
    const PW = L.PW,
      PH = L.PH,
      m = L.m,
      I = L.IMG;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.a);
    ctx.scale(p.s, p.s);
    const lift = p.lift;
    ctx.shadowColor = kitAlpha(photoShadow, 0.26 + lift * 0.1);
    ctx.shadowBlur = (12 + lift * 22) * dpr * p.s;
    ctx.shadowOffsetY = (5 + lift * 12) * dpr * p.s;
    rr(ctx, -PW / 2, -PH / 2, PW, PH, 2.5);
    ctx.fillStyle = pal.paper;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = lin(ctx, -PW / 2, -PH / 2, PW / 2, PH / 2, [
      [0, "rgba(255,255,255,0.5)"],
      [1, paperLow],
    ]);
    ctx.fill();
    ctx.drawImage(src, sx, sy, sw, sh, -PW / 2 + m, -PH / 2 + m, I, I);
    ctx.strokeStyle = "rgba(40,20,10,0.22)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-PW / 2 + m + 0.5, -PH / 2 + m + 0.5, I - 1, I - 1);
    // gloss that slides as it tilts
    const gp = 0.42 + p.a * 0.9;
    ctx.fillStyle = lin(ctx, -PW / 2, -PH / 2, PW / 2, PH * 0.1, [
      [0, "rgba(255,255,255,0)"],
      [kitClamp(gp - 0.12, 0, 1), "rgba(255,255,255,0)"],
      [kitClamp(gp, 0, 1), "rgba(255,255,255,0.16)"],
      [kitClamp(gp + 0.14, 0, 1), "rgba(255,255,255,0)"],
      [1, "rgba(255,255,255,0)"],
    ]);
    ctx.fillRect(-PW / 2 + m, -PH / 2 + m, I, I);
    if (p.cap > 0) {
      const capTop = -PH / 2 + m + I;
      const capH = PH - I - m;
      ctx.save();
      ctx.beginPath();
      ctx.rect(-PW / 2, capTop, PW * easeOut(p.cap), capH);
      ctx.clip();
      ctx.font = `600 ${Math.round(PW * 0.105)}px Caveat, cursive`;
      ctx.fillStyle = captionInk;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(INSTANT_SCENES[p.scene].caption, 0, capTop + capH * 0.52);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCamera(pulse: number) {
    const S = L.S,
      bw = S,
      bh = L.bh;
    const sq = press;
    ctx.save();
    ctx.translate(L.camX, L.camY + sq * 3);
    ctx.scale(1 + sq * 0.012, 1 - sq * 0.03);
    // ground shadow
    ctx.save();
    ctx.translate(0, bh / 2 + S * 0.03);
    ctx.scale(1, 0.12);
    ctx.fillStyle = rad(ctx, 0, 0, bw * 0.6, [
      [0, kitAlpha(groundShadow, 0.35)],
      [1, kitAlpha(groundShadow, 0)],
    ]);
    ctx.beginPath();
    ctx.arc(0, 0, bw * 0.6, 0, 7);
    ctx.fill();
    ctx.restore();
    // eject lip on top
    const lipW = L.PW * L.ejectScale * 1.1;
    rr(ctx, -lipW / 2, -bh / 2 - S * 0.03, lipW, S * 0.05, S * 0.02);
    ctx.fillStyle = pal.trim;
    ctx.fill();
    // body
    ctx.shadowColor = kitAlpha(bodyShadow, 0.3);
    ctx.shadowBlur = 26 * dpr;
    ctx.shadowOffsetY = 12 * dpr;
    rr(ctx, -bw / 2, -bh / 2, bw, bh, S * 0.15);
    ctx.fillStyle = lin(ctx, 0, -bh / 2, 0, bh / 2, [
      [0, pal.body],
      [1, bodyLow],
    ]);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save();
    rr(ctx, -bw / 2, -bh / 2, bw, bh, S * 0.15);
    ctx.clip();
    // dark top band
    const bandH = bh * 0.24;
    ctx.fillStyle = lin(ctx, 0, -bh / 2, 0, -bh / 2 + bandH, [
      [0, kitShade(pal.trim, 0.1)],
      [1, kitShade(pal.trim, -0.06)],
    ]);
    ctx.fillRect(-bw / 2, -bh / 2, bw, bandH);
    // rainbow stripe
    const cols = ["#e5413a", "#f39332", "#f6c935", "#4ba65c", "#2f74c8"];
    const sw = S * 0.042;
    cols.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(-sw * 2.5 + i * sw, -bh / 2 + bandH, sw + 0.5, bh);
    });
    // soft body shading
    ctx.fillStyle = lin(ctx, -bw / 2, 0, bw / 2, 0, [
      [0, "rgba(255,255,255,0.18)"],
      [0.5, "rgba(255,255,255,0)"],
      [1, bodyShade],
    ]);
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1.2;
    rr(ctx, -bw / 2 + 1, -bh / 2 + 1, bw - 2, bh - 2, S * 0.15);
    ctx.stroke();
    // flash window
    const fx = -bw * 0.42,
      fy = -bh / 2 + bandH * 0.18,
      fw = bw * 0.28,
      fh = bandH * 0.64;
    rr(ctx, fx, fy, fw, fh, 4);
    ctx.fillStyle = lin(ctx, 0, fy, 0, fy + fh, [
      [0, "#f1f4f6"],
      [1, "#b8c1c8"],
    ]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = "rgba(90,100,110,0.28)";
    ctx.lineWidth = 1;
    for (let k = fx + 3; k < fx + fw; k += 3.2) {
      ctx.beginPath();
      ctx.moveTo(k, fy);
      ctx.lineTo(k, fy + fh);
      ctx.stroke();
    }
    if (flashWin > 0) {
      ctx.fillStyle = `rgba(255,255,250,${flashWin})`;
      ctx.fillRect(fx, fy, fw, fh);
    }
    ctx.restore();
    if (flashWin > 0) {
      ctx.fillStyle = rad(ctx, fx + fw / 2, fy + fh / 2, S * 0.6, [
        [0, `rgba(255,255,245,${0.8 * flashWin})`],
        [1, "rgba(255,255,245,0)"],
      ]);
      ctx.fillRect(fx - S * 0.6, fy - S * 0.6, S * 1.4, S * 1.4);
    }
    // viewfinder
    const vx = bw * 0.24,
      vy = -bh / 2 + bandH * 0.2,
      vw = bw * 0.15,
      vh = bandH * 0.58;
    rr(ctx, vx, vy, vw, vh, 4);
    ctx.fillStyle = lin(ctx, vx, vy, vx + vw, vy + vh, [
      [0, "#3d4a6a"],
      [0.5, "#0d0f17"],
      [1, "#1c2236"],
    ]);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(vx + 3, vy + 3, vw * 0.3, 2);
    // lens
    const R = S * 0.215,
      ly = -bh * 0.02;
    ctx.save();
    ctx.shadowColor = kitAlpha(lensShadow, 0.35);
    ctx.shadowBlur = 10 * dpr;
    ctx.shadowOffsetY = 4 * dpr;
    ctx.beginPath();
    ctx.arc(0, ly, R * 1.08, 0, 7);
    ctx.fillStyle = lin(ctx, 0, ly - R, 0, ly + R, [
      [0, kitShade(pal.trim, 0.17)],
      [1, kitShade(pal.trim, -0.36)],
    ]);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, ly, R * 1.06, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.9, ly + Math.sin(a) * R * 0.9);
      ctx.lineTo(Math.cos(a) * R * 0.99, ly + Math.sin(a) * R * 0.99);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, ly, R * 0.84, 0, 7);
    ctx.fillStyle = kitShade(pal.trim, -0.69);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, ly, R * 0.64, 0, 7);
    ctx.fillStyle = rad(ctx, -R * 0.15, ly - R * 0.18, R * 0.7, [
      [0, "#4a4fa8"],
      [0.45, "#1a1d4a"],
      [1, "#06060c"],
    ]);
    ctx.fill();
    ctx.strokeStyle = "rgba(150,230,210,0.35)";
    ctx.lineWidth = R * 0.05;
    ctx.beginPath();
    ctx.arc(0, ly, R * 0.46, Math.PI * 1.1, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = "rgba(220,140,255,0.28)";
    ctx.beginPath();
    ctx.arc(0, ly, R * 0.36, Math.PI * 0.1, Math.PI * 0.4);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(-R * 0.22, ly - R * 0.24, R * 0.085, 0, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.beginPath();
    ctx.arc(R * 0.2, ly + R * 0.2, R * 0.04, 0, 7);
    ctx.fill();
    // shutter button
    const bx = bw * 0.355,
      byy = bh * 0.02,
      br = S * 0.058;
    if (photos.length === 0) {
      ctx.strokeStyle = kitAlpha(buttonPulse, 0.55 * (1 - pulse));
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, byy, br * (1.2 + pulse * 1.1), 0, 7);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(bx, byy + press * 1.5, br * 1.12, 0, 7);
    ctx.fillStyle = buttonRing;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, byy + press * 2, br, 0, 7);
    ctx.fillStyle = rad(ctx, bx - br * 0.3, byy - br * 0.3, br * 1.3, [
      [0, buttonHi],
      [0.6, pal.button],
      [1, buttonLow],
    ]);
    ctx.fill();
    // little badge
    ctx.font = `700 ${Math.round(S * 0.055)}px "Space Grotesk", sans-serif`;
    ctx.fillStyle = badgeInk;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("kinetix", -bw * 0.42, bh * 0.36);
    ctx.restore();
  }

  type Arrow = [number, number, number, number, number, number];
  function drawHint(text: string, x: number, y: number, rot: number, alpha: number, arrow: Arrow | null) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.font = `700 ${Math.round(Math.max(18, Math.min(24, W * 0.04)))}px Caveat, cursive`;
    ctx.fillStyle = hintInk;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 0, 0);
    if (arrow) {
      ctx.strokeStyle = hintInk;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(arrow[0], arrow[1]);
      ctx.quadraticCurveTo(arrow[2], arrow[3], arrow[4], arrow[5]);
      ctx.stroke();
      const a = Math.atan2(arrow[5] - arrow[3], arrow[4] - arrow[2]);
      ctx.beginPath();
      ctx.moveTo(arrow[4] - Math.cos(a - 0.5) * 9, arrow[5] - Math.sin(a - 0.5) * 9);
      ctx.lineTo(arrow[4], arrow[5]);
      ctx.lineTo(arrow[4] - Math.cos(a + 0.5) * 9, arrow[5] - Math.sin(a + 0.5) * 9);
      ctx.stroke();
    }
    ctx.restore();
  }

  let hintA = 1,
    shakeHintA = 0;

  return {
    frame(t, dt) {
      time = t;
      press = Math.max(0, press - dt * 5);
      flash = Math.max(0, flash - dt * 2.4);
      flashWin = Math.max(0, flashWin - dt * 3);

      for (const p of photos) {
        p.t += dt;
        if (p.phase === "eject") {
          const k = kitClamp(p.t / 1.35);
          const out = easeInOut(k) + Math.sin(p.t * 70) * 0.004 * (1 - k);
          p.s = L.ejectScale;
          p.x = L.camX;
          p.y = L.slotY + (L.PH * p.s) / 2 - out * L.PH * p.s * 0.88;
          if (k >= 1) {
            p.phase = "fly";
            p.t = 0;
            p.fx = p.x;
            p.fy = p.y;
          }
        } else if (p.phase === "fly") {
          const k = kitClamp(p.t / 0.75);
          const e = easeOut(k);
          p.x = kitLerp(p.fx, p.toX, e);
          p.y = kitLerp(p.fy, p.toY, e) - Math.sin(Math.PI * k) * L.PH * 0.25;
          p.s = kitLerp(L.ejectScale, 1, e);
          p.a = kitLerp(0, p.restA, e) + Math.sin(Math.PI * k) * 0.2;
          p.lift = Math.sin(Math.PI * k);
          if (k >= 1) {
            p.phase = "rest";
            p.t = 0;
            p.s = 1;
          }
        } else {
          const held = drag !== null && drag.p === p;
          if (held && performance.now() - p.lastMove > 60) {
            p.vxs *= Math.exp(-12 * dt);
            p.vys *= Math.exp(-12 * dt);
          }
          if (!held) {
            p.vxs *= Math.exp(-10 * dt);
            p.vys *= Math.exp(-10 * dt);
          }
          const target = p.restA + kitClamp(p.vxs * 0.0005, -0.5, 0.5);
          p.av += (-(p.a - target) * 420 - p.av * 11) * dt;
          p.a += p.av * dt;
          p.lift = kitSmooth(p.lift, held ? 1 : 0, 12, dt);
          const speed = Math.abs(p.vxs) + Math.abs(p.vys) * 0.6;
          p.shake = kitSmooth(p.shake, held ? speed : 0, 6, dt);
        }
        if (p.dev < 1) {
          const boost = kitClamp(p.shake / 650, 0, 2.6);
          p.dev = Math.min(1, p.dev + (dt / 8) * (1 + boost));
        } else {
          p.cap = Math.min(1, p.cap + dt / 1.2);
        }
      }

      // ---- draw
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      // soft window light
      ctx.fillStyle = rad(ctx, W * 0.15, -H * 0.1, H * 1.1, [
        [0, `rgba(255,248,235,${0.45 * lit})`],
        [1, "rgba(255,248,235,0)"],
      ]);
      ctx.fillRect(0, 0, W, H);

      const ej = photos.find((p) => p.phase === "eject");
      if (ej) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, L.slotY - L.S * 0.02);
        ctx.clip();
        drawPhoto(ej);
        ctx.restore();
      }
      drawCamera((t * 0.8) % 1);
      for (const p of photos) if (p.phase !== "eject") drawPhoto(p);

      hintA = kitSmooth(hintA, photos.length === 0 ? 1 : 0, 6, dt);
      const S = L.S;
      if (L.wide) {
        drawHint("click the camera", L.camX + S * 0.62, L.camY - L.bh * 0.95, -0.08, hintA, [
          -S * 0.05,
          18,
          -S * 0.02,
          L.bh * 0.55,
          -S * 0.24,
          L.bh * 0.92,
        ]);
      } else {
        drawHint("tap the camera", L.camX, L.camY - L.bh * 0.95 - 10, -0.05, hintA, null);
      }
      const first = photos.find((p) => p.phase === "rest");
      shakeHintA = kitSmooth(shakeHintA, first && !dragged && first.dev < 0.9 ? 1 : 0, 5, dt);
      if (first) {
        const hy = L.wide ? first.y + L.PH * 0.62 : first.y + L.PH * 0.6;
        drawHint("shake it!  ↔", first.x, Math.min(H - 14, hy), 0.04, shakeHintA, null);
      }

      if (grain) {
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, W, H);
      }
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,252,${flash * flash * 0.85})`;
        ctx.fillRect(0, 0, W, H);
      }
    },
    destroy() {
      // The developer's offscreen WebGL context isn't the runtime's, so hand it back here.
      if (gl) {
        texs.forEach((t) => t && gl.deleteTexture(t));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      photos = [];
      drag = null;
    },
  };
}

export default InstantClassic;
