"use client";

/**
 * ApertureIris — Eight metal aperture blades that spiral open over a photo card; click to take a shot.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#shutter-card
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitClamp, kitMount, kitRand, kitShade, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const apertureIrisColors = {
  /** The dark leather backdrop. */
  backdrop: "#2a2930",
  /** The metal of the eight aperture blades, where the light hits it. */
  blades: "#66686e",
  /** The bezel around the photo and the aperture ring below it. */
  body: "#3a3b43",
};
export type ApertureIrisColors = typeof apertureIrisColors;

export interface ApertureIrisProps {
  /** Change any of its colours; the rest keep their defaults (see apertureIrisColors). */
  colors?: Partial<ApertureIrisColors>;
  /** Extra class names for the wrapper. */
  className?: string;
  /** Extra styles for the wrapper (it fills its parent by default). */
  style?: CSSProperties;
}

export function ApertureIris({ colors, className, style }: ApertureIrisProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...apertureIrisColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as ApertureIrisColors;
    return kitMount(el, (kit) => apertureIris(kit, c));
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

/* ------------------------------------------------------------------ photos (3:2) */

function paintCity(W: number, H: number) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(3),
    hz = Math.round(H * 0.64);
  const up = mk(W, hz),
    u = ctx2d(up);
  u.fillStyle = lin(u, 0, 0, 0, hz, [
    [0, "#0c1132"],
    [0.35, "#2b2460"],
    [0.62, "#7a3a74"],
    [0.86, "#e2636a"],
    [1, "#ffb67a"],
  ]);
  u.fillRect(0, 0, W, hz);
  for (let i = 0; i < 160; i++) {
    u.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`;
    const s = r() < 0.1 ? 2 : 1.2;
    u.fillRect(r() * W, r() * hz * 0.42, s, s);
  }
  u.fillStyle = rad(u, W * 0.8, H * 0.15, H * 0.2, [
    [0, "rgba(255,240,210,0.5)"],
    [1, "rgba(255,240,210,0)"],
  ]);
  u.fillRect(0, 0, W, hz);
  u.fillStyle = "#fff4dc";
  u.beginPath();
  u.arc(W * 0.8, H * 0.15, H * 0.032, 0, 7);
  u.fill();
  for (let i = 0; i < 7; i++) {
    u.fillStyle = `rgba(255,${(140 + r() * 60) | 0},${(150 + r() * 40) | 0},${0.12 + r() * 0.15})`;
    u.beginPath();
    u.ellipse(W * r(), hz * (0.45 + r() * 0.35), W * (0.08 + r() * 0.2), H * (0.004 + r() * 0.008), 0, 0, 7);
    u.fill();
  }
  // far skyline
  let X = -10;
  while (X < W) {
    const bw = 18 + r() * 50,
      bh = H * (0.05 + r() * 0.17);
    u.fillStyle = "#3b2f62";
    u.fillRect(X, hz - bh, bw, bh);
    for (let wy = hz - bh + 6; wy < hz - 4; wy += 9)
      for (let wx = X + 4; wx < X + bw - 4; wx += 7)
        if (r() < 0.14) {
          u.fillStyle = `rgba(255,214,150,${0.35 + r() * 0.4})`;
          u.fillRect(wx, wy, 2.5, 4);
        }
    X += bw + r() * 4;
  }
  // near skyline
  X = -20;
  const lights: [number, boolean][] = [];
  while (X < W) {
    const tall = r() < 0.18;
    const bw = 34 + r() * 70,
      bh = H * (tall ? 0.3 + r() * 0.16 : 0.1 + r() * 0.2);
    const top = hz - bh;
    u.fillStyle = lin(u, X, 0, X + bw, 0, [
      [0, "#1c1734"],
      [1, "#120f24"],
    ]);
    u.fillRect(X, top, bw, bh);
    if (tall) {
      u.fillRect(X + bw * 0.45, top - H * 0.05, 3, H * 0.05);
      u.fillStyle = "#ff4b4b";
      u.fillRect(X + bw * 0.45 - 1, top - H * 0.055, 5, 4);
      u.fillStyle = "#1c1734";
      u.beginPath();
      u.moveTo(X, top);
      u.lineTo(X + bw / 2, top - H * 0.025);
      u.lineTo(X + bw, top);
      u.fill();
    }
    for (let wy = top + 8; wy < hz - 6; wy += 11)
      for (let wx = X + 5; wx < X + bw - 6; wx += 8)
        if (r() < 0.32) {
          const warm = r() < 0.75;
          u.fillStyle = warm ? `rgba(255,${(200 + r() * 40) | 0},130,${0.55 + r() * 0.45})` : `rgba(160,215,255,${0.5 + r() * 0.4})`;
          u.fillRect(wx, wy, 3.5, 5.5);
          if (r() < 0.25) lights.push([wx + 1.5, warm]);
        }
    X += bw + r() * 6;
  }
  u.fillStyle = lin(u, 0, hz - H * 0.08, 0, hz, [
    [0, "rgba(255,170,140,0)"],
    [1, "rgba(255,170,140,0.22)"],
  ]);
  u.fillRect(0, hz - H * 0.08, W, H * 0.08);
  x.drawImage(up, 0, 0);
  x.save();
  x.translate(0, hz * 2);
  x.scale(1, -1);
  x.globalAlpha = 0.5;
  x.drawImage(up, 0, 0);
  x.restore();
  x.fillStyle = lin(x, 0, hz, 0, H, [
    [0, "rgba(14,12,40,0.35)"],
    [1, "rgba(6,6,20,0.92)"],
  ]);
  x.fillRect(0, hz, W, H - hz);
  for (const [lx, warm] of lights) {
    const len = H * (0.04 + r() * 0.16);
    x.fillStyle = lin(x, 0, hz, 0, hz + len, [
      [0, warm ? "rgba(255,210,140,0.6)" : "rgba(160,215,255,0.5)"],
      [1, "rgba(255,210,140,0)"],
    ]);
    x.fillRect(lx - 1 + (r() - 0.5) * 2, hz + 2, 2.2, len);
  }
  for (let i = 0; i < 120; i++) {
    x.fillStyle = `rgba(255,180,190,${0.03 + r() * 0.07})`;
    x.fillRect(r() * W, hz + Math.pow(r(), 1.4) * (H - hz), W * (0.02 + r() * 0.08), 1.2);
  }
  x.fillStyle = "#0b0a1a";
  x.fillRect(0, hz, W, 3);
  return c;
}

function paintAlpine(W: number, H: number) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(8),
    hz = Math.round(H * 0.58);
  const up = mk(W, hz),
    u = ctx2d(up);
  u.fillStyle = lin(u, 0, 0, 0, hz, [
    [0, "#2f78c9"],
    [0.6, "#86bde9"],
    [1, "#dbeef8"],
  ]);
  u.fillRect(0, 0, W, hz);
  u.drawImage(cloudLayer(200, 60, 9, [255, 255, 255], 0.52, 0.74, 0.92, 3), 0, hz * 0.02, W, hz * 0.45);
  const far = ridge(r, 7, [hz * 0.78, hz * 0.3, hz * 0.1, hz * 0.36, hz * 0.22, hz * 0.6], hz * 0.18, 0.52);
  ridgePath(u, far, 0, W, hz);
  u.fillStyle = lin(u, 0, hz * 0.1, 0, hz, [
    [0, "#8796ad"],
    [1, "#4d5f78"],
  ]);
  u.fill();
  u.save();
  ridgePath(u, far, 0, W, hz);
  u.clip();
  u.fillStyle = lin(u, 0, hz * 0.08, 0, hz * 0.55, [
    [0, "rgba(255,255,255,1)"],
    [0.55, "rgba(245,250,255,0.75)"],
    [1, "rgba(245,250,255,0)"],
  ]);
  u.fillRect(0, 0, W, hz);
  u.fillStyle = "rgba(40,60,100,0.3)";
  u.beginPath();
  u.moveTo(W * 0.4, hz * 0.08);
  u.lineTo(W * 0.62, hz * 0.4);
  u.lineTo(W * 0.66, hz);
  u.lineTo(W, hz);
  u.lineTo(W, 0);
  u.closePath();
  u.fill();
  for (let i = 0; i < 46; i++) {
    const gx = r() * W,
      gy = hz * (0.22 + r() * 0.3),
      len = hz * (0.04 + r() * 0.1),
      lean = (gx < W * 0.45 ? -1 : 1) * W * (0.004 + r() * 0.012);
    u.strokeStyle = `rgba(60,75,105,${0.12 + r() * 0.14})`;
    u.lineWidth = 1 + r() * 2.5;
    u.beginPath();
    u.moveTo(gx, gy);
    u.quadraticCurveTo(gx + lean * 0.3, gy + len * 0.5, gx + lean, gy + len);
    u.stroke();
  }
  u.restore();
  const mid = ridge(r, 7, [hz * 0.86, hz * 0.66, hz * 0.74, hz * 0.6, hz * 0.8], hz * 0.1, 0.55);
  ridgePath(u, mid, 0, W, hz);
  u.fillStyle = lin(u, 0, hz * 0.6, 0, hz, [
    [0, "#3f6a54"],
    [1, "#24443a"],
  ]);
  u.fill();
  for (let i = 0; i < 160; i++) pine(u, r() * W, hz + 1, H * (0.03 + Math.pow(r(), 2) * 0.1), r() < 0.5 ? "#173328" : "#1e3d31");
  x.drawImage(up, 0, 0);
  x.save();
  x.translate(0, hz * 2);
  x.scale(1, -1);
  x.globalAlpha = 0.62;
  x.drawImage(up, 0, 0);
  x.restore();
  x.fillStyle = lin(x, 0, hz, 0, H, [
    [0, "rgba(20,140,140,0.35)"],
    [1, "rgba(6,60,70,0.85)"],
  ]);
  x.fillRect(0, hz, W, H - hz);
  for (let i = 0; i < 140; i++) {
    x.fillStyle = `rgba(230,255,250,${0.04 + r() * 0.12})`;
    const ww = W * (0.02 + r() * 0.12);
    x.fillRect(r() * W - ww / 2, hz + 3 + Math.pow(r(), 1.5) * (H - hz), ww, 1.3);
  }
  x.fillStyle = "#14281f";
  x.fillRect(0, hz - 1, W, 3);
  return c;
}

function paintLavender(W: number, H: number) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(14),
    hz = H * 0.5;
  x.fillStyle = lin(x, 0, 0, 0, hz, [
    [0, "#2a2a6c"],
    [0.42, "#9a5a9e"],
    [0.74, "#f08a6c"],
    [1, "#ffd49a"],
  ]);
  x.fillRect(0, 0, W, hz + 2);
  const sx = W * 0.62,
    sy = hz - H * 0.035;
  x.fillStyle = rad(x, sx, sy, W * 0.45, [
    [0, "rgba(255,230,170,0.85)"],
    [0.2, "rgba(255,170,120,0.3)"],
    [1, "rgba(255,150,120,0)"],
  ]);
  x.fillRect(0, 0, W, hz + 2);
  x.fillStyle = "#fff5d6";
  x.beginPath();
  x.arc(sx, sy, H * 0.05, 0, 7);
  x.fill();
  for (let i = 0; i < 8; i++) {
    x.fillStyle = `rgba(255,${(150 + r() * 70) | 0},${(140 + r() * 50) | 0},${0.15 + r() * 0.2})`;
    x.beginPath();
    x.ellipse(W * r(), hz * (0.2 + r() * 0.6), W * (0.08 + r() * 0.2), H * (0.004 + r() * 0.01), 0, 0, 7);
    x.fill();
  }
  const far = ridge(r, 6, [hz * 1.0, hz * 0.9, hz * 0.95, hz * 0.88, hz * 0.98], H * 0.03, 0.5);
  ridgePath(x, far, 0, W, H);
  x.fillStyle = "#7b5590";
  x.fill();
  const mid = ridge(r, 6, [hz * 1.04, hz * 0.97, hz * 1.0, hz * 0.95, hz * 1.03], H * 0.02, 0.5);
  ridgePath(x, mid, 0, W, H);
  x.fillStyle = "#4e3870";
  x.fill();
  // tree
  const tx = W * 0.8,
    ty = hz * 0.98;
  x.fillStyle = "#22183a";
  x.fillRect(tx - 3, ty - H * 0.08, 6, H * 0.08);
  for (let k = 0; k < 14; k++) {
    x.beginPath();
    x.arc(tx + (r() - 0.5) * H * 0.12, ty - H * 0.1 - r() * H * 0.06, H * (0.025 + r() * 0.025), 0, 7);
    x.fill();
  }
  // field
  x.fillStyle = lin(x, 0, hz, 0, H, [
    [0, "#4a3274"],
    [1, "#1d1230"],
  ]);
  x.fillRect(0, hz + H * 0.01, W, H);
  const vx = W * 0.52,
    vy = hz + H * 0.005;
  for (let k = -16; k <= 16; k++) {
    const bx = vx + k * W * 0.115;
    for (let i = 0; i < 260; i++) {
      const t = Math.pow(i / 260, 1.7);
      const y = vy + (H - vy) * t;
      const xc = vx + (bx - vx) * t;
      const spread = W * 0.075 * t;
      const n = 1 + Math.floor(t * 4);
      for (let m = 0; m < n; m++) {
        const px = xc + (r() - 0.5) * spread;
        const sz = 0.6 + t * 6 * (0.6 + r() * 0.6);
        const rim = Math.max(0, 1 - Math.abs(px - sx) / (W * 0.5)) * (1 - t);
        const hue = r();
        x.fillStyle =
          hue < 0.6
            ? `rgb(${(140 + rim * 90) | 0},${(95 + rim * 60) | 0},${(210 + rim * 30) | 0})`
            : hue < 0.85
            ? `rgb(${(110 + rim * 80) | 0},${(80 + rim * 60) | 0},${(190 + rim * 40) | 0})`
            : `rgb(${(200 + rim * 50) | 0},${(140 + rim * 60) | 0},${(225 + rim * 20) | 0})`;
        x.beginPath();
        x.ellipse(px, y - sz * 0.6, sz * 0.45, sz, 0, 0, 7);
        x.fill();
      }
    }
  }
  x.fillStyle = lin(x, 0, hz - 6, 0, hz + H * 0.06, [
    [0, "rgba(255,200,170,0)"],
    [0.5, "rgba(255,200,170,0.3)"],
    [1, "rgba(255,200,170,0)"],
  ]);
  x.fillRect(0, hz - 6, W, H * 0.07);
  return c;
}

const IRIS_PHOTOS: { paint: (W: number, H: number) => HTMLCanvasElement; caption: string }[] = [
  { paint: paintCity, caption: "City at dusk" },
  { paint: paintAlpine, caption: "Alpine lake" },
  { paint: paintLavender, caption: "Lavender fields" },
];

/* ------------------------------------------------------------------ the component */

interface Blade {
  phi: number;
  /** Outward normal and direction of the blade's inner edge. */
  n: Pt;
  d: Pt;
  /** Where the inner edge touches the opening, and the centre. */
  T: Pt;
  C: Pt;
  P0: Pt;
  P1: Pt;
  P2: Pt;
  P3: Pt;
}

function apertureIris(kit: Kit, pal: ApertureIrisColors): KitApi {
  const { stage } = kit;
  // The blade metal at some brightness: 1 is the blades colour itself, lower is darker.
  const metal = (k: number) => kitShade(pal.blades, k - 1);
  const view = kit.canvas2d();
  const ctx = view.ctx;
  const PH_W = 1200,
    PH_H = 800;
  const imgs: (HTMLCanvasElement | null)[] = IRIS_PHOTOS.map(() => null);
  const photo = (i: number): HTMLCanvasElement => {
    const have = imgs[i];
    if (have) return have;
    const made = IRIS_PHOTOS[i].paint(PH_W, PH_H);
    imgs[i] = made;
    return made;
  };
  photo(0);
  kit.timeout(() => photo(1), 300);
  kit.timeout(() => photo(2), 700);

  // leatherette backdrop tile
  const leather = (() => {
    const S = 180,
      n = noise(S, S, 5, 36, 2),
      rnd = kitRand(9),
      c = mk(S, S),
      x = ctx2d(c),
      img = x.createImageData(S, S);
    for (let i = 0; i < n.length; i++) {
      const v = kitClamp((n[i] - 0.5) * 3 + 0.5 + (rnd() - 0.5) * 0.4) * 255;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 9;
    }
    x.putImageData(img, 0, 0);
    return c;
  })();

  let W = 1,
    H = 1,
    dpr = 1;
  const card = { x: 0, y: 0, w: 1, h: 1, r: 18 };
  const strip = { x: 0, y: 0, w: 1, h: 34 };
  let bgPat: CanvasPattern | null = null;
  view.onResize((v) => {
    W = v.w;
    H = v.h;
    dpr = v.dpr;
    const stripH = 34,
      gap = 18,
      margin = 26;
    const ch = Math.min((W - margin * 2) / 1.5, H - margin * 2 - stripH - gap);
    card.h = ch;
    card.w = ch * 1.5;
    card.x = (W - card.w) / 2;
    card.y = (H - (ch + gap + stripH)) / 2;
    card.r = Math.max(12, ch * 0.05);
    strip.w = Math.min(card.w * 0.8, 420);
    strip.h = stripH;
    strip.x = (W - strip.w) / 2;
    strip.y = card.y + card.h + gap;
    bgPat = ctx.createPattern(leather, "repeat");
  });

  let open = 0,
    openV = 0,
    hover = false,
    idx = 0,
    frameNo = 1,
    flash = 0;
  let snap: { phase: "close" | "hold"; t: number } | null = null;

  const N = 8;
  const shoot = () => {
    if (snap) return;
    flash = 1;
    snap = { phase: "close", t: 0 };
  };
  stage.style.cursor = "pointer";
  kit.cleanup(() => (stage.style.cursor = ""));
  kit.on<PointerEvent>(stage, "pointerenter", (e) => {
    if (e.pointerType === "mouse") hover = true;
  });
  kit.on<PointerEvent>(stage, "pointerleave", (e) => {
    if (e.pointerType === "mouse") hover = false;
  });
  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    if (e.pointerType === "mouse") {
      hover = true;
      shoot();
    } else if (!hover) hover = true;
    else shoot();
  });

  function blade(i: number, r: number, spin: number, Rfar: number): Blade {
    const C: Pt = [card.x + card.w / 2, card.y + card.h / 2];
    const phi = spin + (i * Math.PI * 2) / N;
    const n: Pt = [Math.cos(phi), Math.sin(phi)],
      d: Pt = [-Math.sin(phi), Math.cos(phi)];
    const T: Pt = [C[0] + n[0] * r, C[1] + n[1] * r];
    const s = r * Math.tan(Math.PI / N);
    return {
      phi,
      n,
      d,
      T,
      C,
      P0: [T[0] - d[0] * (s * 2.6 + 2), T[1] - d[1] * (s * 2.6 + 2)],
      P1: [T[0] + d[0] * Rfar, T[1] + d[1] * Rfar],
      P2: [C[0] + Math.cos(phi + 0.35) * Rfar, C[1] + Math.sin(phi + 0.35) * Rfar],
      P3: [C[0] + Math.cos(phi - 0.9) * Rfar, C[1] + Math.sin(phi - 0.9) * Rfar],
    };
  }
  const polyPath = (b: Blade) => {
    ctx.beginPath();
    ctx.moveTo(b.P0[0], b.P0[1]);
    ctx.lineTo(b.P1[0], b.P1[1]);
    ctx.lineTo(b.P2[0], b.P2[1]);
    ctx.lineTo(b.P3[0], b.P3[1]);
    ctx.closePath();
  };
  // the half-plane on the inner side of a blade's edge line
  const innerSidePath = (b: Blade, BIG: number) => {
    const { T, n, d } = b;
    ctx.beginPath();
    ctx.moveTo(T[0] + d[0] * BIG, T[1] + d[1] * BIG);
    ctx.lineTo(T[0] - d[0] * BIG, T[1] - d[1] * BIG);
    ctx.lineTo(T[0] - d[0] * BIG - n[0] * BIG, T[1] - d[1] * BIG - n[1] * BIG);
    ctx.lineTo(T[0] + d[0] * BIG - n[0] * BIG, T[1] + d[1] * BIG - n[1] * BIG);
    ctx.closePath();
  };

  function drawIris(r: number, spin: number) {
    const halfDiag = Math.hypot(card.w, card.h) / 2;
    const Rfar = Math.max(r * 3.6, halfDiag * 2.3);
    const blades: Blade[] = [];
    for (let i = 0; i < N; i++) blades.push(blade(i, r, spin, Rfar));
    // shadow the blades throw on the photo around the opening
    if (r > 0.5) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(card.x - 50, card.y - 50, card.w + 100, card.h + 100);
      const s = r * Math.tan(Math.PI / N);
      blades.forEach((b, i) => {
        const V: Pt = [b.T[0] - b.d[0] * s, b.T[1] - b.d[1] * s];
        if (i) ctx.lineTo(V[0], V[1]);
        else ctx.moveTo(V[0], V[1]);
      });
      ctx.closePath();
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 22 * dpr;
      ctx.fillStyle = "#000";
      ctx.fill("evenodd");
      ctx.restore();
    }
    const BIG = Rfar * 3;
    for (let i = 0; i < N; i++) {
      const b = blades[i];
      const prev = blades[(i + N - 1) % N];
      const bright = 0.5 + 0.5 * Math.cos(b.phi - 2.35);
      const lo = (22 + bright * 22) / 102,
        hi = (52 + bright * 50) / 102;
      ctx.save();
      polyPath(b);
      ctx.clip();
      innerSidePath(prev, BIG);
      ctx.clip();
      // body
      const out: Pt = [b.T[0] + b.n[0] * halfDiag, b.T[1] + b.n[1] * halfDiag];
      ctx.fillStyle = lin(ctx, b.T[0], b.T[1], out[0], out[1], [
        [0, metal(hi)],
        [0.45, metal((lo + hi) / 2)],
        [1, metal(lo)],
      ]);
      polyPath(b);
      ctx.fill();
      // brushed sheen band parallel to the edge
      ctx.fillStyle = lin(ctx, b.T[0], b.T[1], out[0], out[1], [
        [0, "rgba(255,255,255,0)"],
        [0.08, `rgba(255,255,255,${0.05 + bright * 0.1})`],
        [0.16, "rgba(255,255,255,0)"],
        [0.34, "rgba(255,255,255,0)"],
        [0.4, `rgba(255,255,255,${0.03 + bright * 0.05})`],
        [0.48, "rgba(255,255,255,0)"],
      ]);
      ctx.fill();
      // shadow of the blade lying on top of this one
      const sh: Pt = [prev.T[0] - prev.n[0] * 16, prev.T[1] - prev.n[1] * 16];
      ctx.fillStyle = lin(ctx, prev.T[0], prev.T[1], sh[0], sh[1], [
        [0, "rgba(0,0,0,0.55)"],
        [1, "rgba(0,0,0,0)"],
      ]);
      ctx.fill();
      // lit edge
      ctx.strokeStyle = `rgba(255,255,255,${0.22 + bright * 0.4})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(b.P0[0], b.P0[1]);
      ctx.lineTo(b.P1[0], b.P1[1]);
      ctx.stroke();
      ctx.restore();
    }
  }

  const fStops = ["1.4", "2", "2.8", "4", "5.6", "8", "11", "16", "22"];
  function drawStrip(o: number) {
    const { x: X, y: Y, w: SW, h: SH } = strip;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 16 * dpr;
    ctx.shadowOffsetY = 6 * dpr;
    rr(ctx, X, Y, SW, SH, 9);
    ctx.fillStyle = lin(ctx, 0, Y, 0, Y + SH, [
      [0, kitShade(pal.body, -0.1)],
      [0.5, kitShade(pal.body, -0.6)],
      [1, kitShade(pal.body, -0.275)],
    ]);
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, X, Y, SW, SH, 9);
    ctx.clip();
    // knurling, rotates with the ring
    const shift = (o * 120) % 5;
    for (let k = X - 5 + shift; k < X + SW + 5; k += 5) {
      ctx.fillStyle = "rgba(255,255,255,0.09)";
      ctx.fillRect(k, Y + 2, 1.5, 6);
      ctx.fillRect(k, Y + SH - 8, 1.5, 6);
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(k + 2, Y + 2, 1.5, 6);
      ctx.fillRect(k + 2, Y + SH - 8, 1.5, 6);
    }
    const spacing = Math.min(58, SW / 6.5);
    const fIdx = (1 - kitClamp(o)) * (fStops.length - 1);
    const cx = X + SW / 2;
    ctx.font = `600 12px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fStops.forEach((f, k) => {
      const px = cx + (k - fIdx) * spacing;
      const fade = kitClamp(1 - Math.abs(px - cx) / (SW / 2));
      const near = 1 - kitClamp(Math.abs(k - fIdx));
      ctx.fillStyle = near > 0.5 ? `rgba(255,255,255,${fade})` : `rgba(160,162,175,${fade * 0.9})`;
      ctx.fillText(f, px, Y + SH / 2 + 0.5);
    });
    ctx.restore();
    // index mark
    ctx.fillStyle = "#ff8a3d";
    ctx.beginPath();
    ctx.moveTo(X + SW / 2 - 5, Y - 9);
    ctx.lineTo(X + SW / 2 + 5, Y - 9);
    ctx.lineTo(X + SW / 2, Y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.font = `600 10px "JetBrains Mono", monospace`;
    ctx.fillStyle = "rgba(200,200,210,0.55)";
    ctx.textAlign = "left";
    ctx.fillText("APERTURE", X, Y + SH + 14);
    ctx.textAlign = "right";
    ctx.fillText(`FRAME ${String(frameNo).padStart(2, "0")} / 36`, X + SW, Y + SH + 14);
  }

  return {
    frame(t, dt) {
      flash = Math.max(0, flash - dt * 3.2);
      let target = hover ? 1 : 0;
      let k = 75,
        c = 15;
      if (snap) {
        snap.t += dt;
        if (snap.phase === "close") {
          target = 0;
          k = 1400;
          c = 70;
          if (open < 0.02 || snap.t > 0.35) {
            snap = { phase: "hold", t: 0 };
            idx = (idx + 1) % IRIS_PHOTOS.length;
            frameNo = (frameNo % 36) + 1;
          }
        } else if (snap.phase === "hold") {
          target = 0;
          k = 1400;
          c = 70;
          if (snap.t > 0.16) snap = null;
        }
      }
      const steps = 4,
        h = dt / steps;
      for (let s = 0; s < steps; s++) {
        openV += ((target - open) * k - openV * c) * h;
        open += openV * h;
      }

      // backdrop
      ctx.fillStyle = rad(ctx, W / 2, H * 0.42, Math.hypot(W, H) * 0.62, [
        [0, pal.backdrop],
        [1, kitShade(pal.backdrop, -0.69)],
      ]);
      ctx.fillRect(0, 0, W, H);
      if (bgPat) {
        ctx.fillStyle = bgPat;
        ctx.fillRect(0, 0, W, H);
      }

      // card bezel
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = 30 * dpr;
      ctx.shadowOffsetY = 12 * dpr;
      rr(ctx, card.x - 6, card.y - 6, card.w + 12, card.h + 12, card.r + 5);
      ctx.fillStyle = lin(ctx, 0, card.y - 6, 0, card.y + card.h + 6, [
        [0, pal.body],
        [1, kitShade(pal.body, -0.655)],
      ]);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      rr(ctx, card.x - 5.5, card.y - 5.5, card.w + 11, card.h + 11, card.r + 4.5);
      ctx.stroke();

      ctx.save();
      rr(ctx, card.x, card.y, card.w, card.h, card.r);
      ctx.clip();
      const img = photo(idx);
      ctx.drawImage(img, card.x, card.y, card.w, card.h);
      // caption
      ctx.fillStyle = lin(ctx, 0, card.y + card.h * 0.7, 0, card.y + card.h, [
        [0, "rgba(0,0,0,0)"],
        [1, "rgba(0,0,0,0.45)"],
      ]);
      ctx.fillRect(card.x, card.y + card.h * 0.7, card.w, card.h * 0.3);
      ctx.fillStyle = "#fff";
      ctx.font = `600 ${Math.round(Math.max(13, card.h * 0.055))}px Inter, sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(IRIS_PHOTOS[idx].caption, card.x + 18, card.y + card.h - 18);
      if (card.w > 420) {
        ctx.font = `500 11px "JetBrains Mono", monospace`;
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.textAlign = "right";
        ctx.fillText(`ƒ/1.4 · 1/250 · ISO 100`, card.x + card.w - 18, card.y + card.h - 19);
      }

      const halfDiag = Math.hypot(card.w, card.h) / 2;
      const o = kitClamp(open, 0, 1.15);
      const rMin = Math.max(4, halfDiag * 0.03);
      const r = rMin + Math.max(0, o) * (halfDiag * 1.04 - rMin);
      const spin = (1 - kitClamp(open)) * 1.3 + 0.25;
      if (r < halfDiag * 1.02) drawIris(r, spin);
      // inner bevel
      ctx.restore();
      ctx.save();
      rr(ctx, card.x, card.y, card.w, card.h, card.r);
      ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      drawStrip(kitClamp(open));

      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flash * flash * 0.9})`;
        ctx.fillRect(0, 0, W, H);
      }
    },
  };
}

export default ApertureIris;
