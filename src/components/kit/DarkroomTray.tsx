"use client";

/**
 * DarkroomTray — A black-and-white print rising out of white paper in a developer tray under a red safelight.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#polaroid-develop
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitGl, kitHex, kitMount, kitRand, kitRgb, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const darkroomTrayColors = {
  /** The dark of the room: the bench, the floor of the tray and the print's deepest blacks. */
  backdrop: "#030000",
  /** The safelight, and everything it lights: dim rims, the bright paper, the glints on the liquid. */
  safelight: "#e62617",
  /** The glowing timer and its label in the top corners. */
  timer: "#ff4a36",
};
export type DarkroomTrayColors = typeof darkroomTrayColors;

export interface DarkroomTrayProps {
  /** Change any of its colours; the rest keep their defaults (see darkroomTrayColors). */
  colors?: Partial<DarkroomTrayColors>;
  /** Extra class names for the wrapper. */
  className?: string;
  /** Extra styles for the wrapper (it fills its parent by default). */
  style?: CSSProperties;
}

export function DarkroomTray({ colors, className, style }: DarkroomTrayProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...darkroomTrayColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as DarkroomTrayColors;
    return kitMount(el, (kit) => darkroomTray(kit, c));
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

/**
 * A colour deepened (p above 1) or paled (p below 1) channel by channel, then scaled by k. Under a coloured light,
 * dim things look a deeper, purer shade of it and bright things a paler one.
 */
function tone(hex: string, p: number, k: number): string {
  const f = (v: number) => Math.min(1, Math.pow(v / 255, p) * k) * 255;
  const [r, g, b] = kitRgb(hex);
  return kitHex(f(r), f(g), f(b));
}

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

/* ------------------------------------------------------------------ black-and-white prints */

function paintLighthouse(W: number, H: number) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(5),
    hz = H * 0.6;
  x.fillStyle = lin(x, 0, 0, 0, hz, [
    [0, "#2e2e2e"],
    [0.55, "#7d7d7d"],
    [1, "#d6d6d6"],
  ]);
  x.fillRect(0, 0, W, hz);
  x.fillStyle = rad(x, W * 0.3, hz * 0.62, W * 0.45, [
    [0, "rgba(255,255,255,0.75)"],
    [0.35, "rgba(255,255,255,0.18)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  x.fillRect(0, 0, W, hz);
  x.drawImage(cloudLayer(220, 90, 9, [245, 245, 245], 0.48, 0.8, 0.8, 4), 0, 0, W, hz * 0.85);
  x.drawImage(cloudLayer(220, 90, 12, [38, 38, 38], 0.55, 0.85, 0.7, 4), 0, -hz * 0.05, W, hz * 0.7);
  // god rays
  x.save();
  x.globalAlpha = 0.12;
  x.fillStyle = "#fff";
  for (let i = 0; i < 6; i++) {
    const a = -0.2 + i * 0.16;
    x.beginPath();
    x.moveTo(W * 0.3, hz * 0.55);
    x.lineTo(W * 0.3 + Math.cos(a + 1.2) * W, hz * 0.55 + Math.sin(a + 1.2) * W);
    x.lineTo(W * 0.3 + Math.cos(a + 1.26) * W, hz * 0.55 + Math.sin(a + 1.26) * W);
    x.closePath();
    x.fill();
  }
  x.restore();
  x.fillStyle = lin(x, 0, hz, 0, H, [
    [0, "#a8a8a8"],
    [0.3, "#6e6e6e"],
    [1, "#262626"],
  ]);
  x.fillRect(0, hz, W, H - hz);
  for (let i = 0; i < 160; i++) {
    const yy = hz + Math.pow(r(), 1.4) * (H - hz);
    const ww = W * (0.02 + r() * 0.12);
    const near = Math.abs(r() * W - W * 0.3) < W * 0.18;
    x.fillStyle = `rgba(255,255,255,${(near ? 0.25 : 0.07) + r() * 0.12})`;
    x.fillRect(W * 0.3 + (r() - 0.5) * W * (near ? 0.35 : 1.4) - ww / 2, yy, ww, 1.2 + r() * 1.5);
  }
  // cliff
  const cl = ridge(r, 6, [H * 0.66, H * 0.5, H * 0.46, H * 0.47, H * 0.5], H * 0.05, 0.55);
  ridgePath(x, cl, W * 0.46, W, H);
  x.fillStyle = lin(x, W * 0.5, H * 0.45, W, H, [
    [0, "#3a3a3a"],
    [1, "#141414"],
  ]);
  x.fill();
  x.save();
  ridgePath(x, cl, W * 0.46, W, H);
  x.clip();
  for (let i = 0; i < 220; i++) {
    const rx = W * (0.46 + r() * 0.54),
      ry = H * (0.48 + r() * 0.52);
    x.strokeStyle = r() < 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.35)";
    x.lineWidth = 1 + r() * 2.5;
    x.beginPath();
    x.moveTo(rx, ry);
    x.lineTo(rx + (r() - 0.3) * W * 0.05, ry + r() * H * 0.04);
    x.stroke();
  }
  x.fillStyle = "rgba(120,120,120,0.55)";
  x.beginPath();
  x.moveTo(W * 0.5, H * 0.6);
  cl.forEach((y, i) => x.lineTo(W * 0.46 + (i / (cl.length - 1)) * W * 0.54, y + 4));
  x.lineTo(W, H * 0.52);
  x.closePath();
  x.fill();
  x.restore();
  // lighthouse
  const lx = W * 0.73,
    by = H * 0.48,
    th = H * 0.33,
    bw = W * 0.036,
    tw = W * 0.024,
    ty = by - th;
  x.fillStyle = "rgba(255,255,255,0.35)";
  x.beginPath();
  x.moveTo(lx, ty - H * 0.03);
  x.lineTo(-W * 0.05, ty - H * 0.2);
  x.lineTo(-W * 0.05, ty + H * 0.12);
  x.closePath();
  x.fillStyle = lin(x, lx, 0, 0, 0, [
    [0, "rgba(255,255,255,0.55)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  x.fill();
  x.beginPath();
  x.moveTo(lx - bw, by);
  x.lineTo(lx - tw, ty);
  x.lineTo(lx + tw, ty);
  x.lineTo(lx + bw, by);
  x.closePath();
  x.fillStyle = lin(x, lx - bw, 0, lx + bw, 0, [
    [0, "#f6f6f6"],
    [0.55, "#d8d8d8"],
    [1, "#7c7c7c"],
  ]);
  x.fill();
  x.save();
  x.clip();
  x.fillStyle = "#262626";
  x.fillRect(lx - bw, ty + th * 0.28, bw * 2, th * 0.14);
  x.fillRect(lx - bw, ty + th * 0.62, bw * 2, th * 0.14);
  x.restore();
  x.fillStyle = "#1e1e1e";
  x.fillRect(lx - tw * 1.45, ty - H * 0.008, tw * 2.9, H * 0.012);
  x.fillRect(lx - tw * 0.9, ty - H * 0.055, tw * 1.8, H * 0.05);
  x.fillStyle = rad(x, lx, ty - H * 0.032, W * 0.06, [
    [0, "rgba(255,255,255,1)"],
    [0.25, "rgba(255,255,255,0.6)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  x.fillRect(lx - W * 0.06, ty - H * 0.1, W * 0.12, H * 0.14);
  x.fillStyle = "#1a1a1a";
  x.beginPath();
  x.moveTo(lx - tw, ty - H * 0.055);
  x.quadraticCurveTo(lx, ty - H * 0.1, lx + tw, ty - H * 0.055);
  x.fill();
  x.fillRect(lx - 1.5, ty - H * 0.11, 3, H * 0.02);
  // foreground rocks + spray
  x.fillStyle = "#121212";
  x.beginPath();
  x.moveTo(0, H);
  x.lineTo(0, H * 0.82);
  x.quadraticCurveTo(W * 0.08, H * 0.76, W * 0.15, H * 0.84);
  x.quadraticCurveTo(W * 0.2, H * 0.8, W * 0.27, H * 0.9);
  x.lineTo(W * 0.3, H);
  x.closePath();
  x.fill();
  x.drawImage(cloudLayer(120, 50, 31, [255, 255, 255], 0.55, 0.8, 0.75, 4), W * 0.08, H * 0.72, W * 0.3, H * 0.14);
  x.drawImage(cloudLayer(120, 50, 37, [255, 255, 255], 0.55, 0.8, 0.6, 4), W * 0.4, H * 0.82, W * 0.25, H * 0.1);
  x.strokeStyle = "#1a1a1a";
  x.lineWidth = 2.2;
  for (let i = 0; i < 5; i++) {
    const bx = W * (0.15 + r() * 0.3),
      by2 = H * (0.12 + r() * 0.2),
      bs = W * (0.008 + r() * 0.008);
    x.beginPath();
    x.moveTo(bx - bs, by2 - bs * 0.3);
    x.quadraticCurveTo(bx - bs * 0.4, by2 - bs * 0.8, bx, by2);
    x.quadraticCurveTo(bx + bs * 0.4, by2 - bs * 0.8, bx + bs, by2 - bs * 0.3);
    x.stroke();
  }
  return c;
}

function paintPeak(W: number, H: number) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(17),
    hz = H * 0.7;
  x.fillStyle = lin(x, 0, 0, 0, hz, [
    [0, "#4a4a4a"],
    [0.6, "#a5a5a5"],
    [1, "#e2e2e2"],
  ]);
  x.fillRect(0, 0, W, H);
  x.drawImage(cloudLayer(220, 80, 44, [250, 250, 250], 0.5, 0.78, 0.7, 4), 0, 0, W, H * 0.4);
  const pk = ridge(r, 7, [H * 0.72, H * 0.42, H * 0.12, H * 0.4, H * 0.66], H * 0.12, 0.53);
  ridgePath(x, pk, -W * 0.05, W * 1.05, H);
  x.fillStyle = "#8a8a8a";
  x.fill();
  x.save();
  ridgePath(x, pk, -W * 0.05, W * 1.05, H);
  x.clip();
  x.fillStyle = lin(x, 0, H * 0.1, 0, H * 0.55, [
    [0, "#fafafa"],
    [0.65, "#e0e0e0"],
    [1, "rgba(200,200,200,0)"],
  ]);
  x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(30,30,30,0.45)";
  x.beginPath();
  x.moveTo(W * 0.5, H * 0.1);
  x.lineTo(W * 0.62, H * 0.3);
  x.lineTo(W * 0.58, H * 0.5);
  x.lineTo(W * 0.75, H * 0.7);
  x.lineTo(W * 1.1, H * 0.7);
  x.lineTo(W * 1.1, H * 0.2);
  x.closePath();
  x.fill();
  x.strokeStyle = "rgba(40,40,40,0.35)";
  for (let i = 0; i < 90; i++) {
    const gx = W * (0.2 + r() * 0.6),
      gy = H * (0.2 + r() * 0.3);
    x.lineWidth = 1 + r() * 2.5;
    x.beginPath();
    x.moveTo(gx, gy);
    x.lineTo(gx + (r() - 0.5) * W * 0.03, gy + H * (0.04 + r() * 0.12));
    x.stroke();
  }
  x.restore();
  const mid = ridge(r, 7, [H * 0.72, H * 0.6, H * 0.66, H * 0.56, H * 0.7], H * 0.06, 0.55);
  ridgePath(x, mid, 0, W, H);
  x.fillStyle = "#5a5a5a";
  x.fill();
  x.fillStyle = lin(x, 0, H * 0.58, 0, H * 0.75, [
    [0, "rgba(240,240,240,0)"],
    [1, "rgba(240,240,240,0.65)"],
  ]);
  x.fillRect(0, H * 0.58, W, H * 0.17);
  x.fillStyle = lin(x, 0, H * 0.74, 0, H, [
    [0, "#3a3a3a"],
    [1, "#151515"],
  ]);
  x.fillRect(0, H * 0.74, W, H * 0.26);
  for (let i = 0; i < 90; i++) {
    const t = r();
    pine(x, r() * W, H * (0.76 + t * 0.26), H * (0.05 + t * t * 0.22), t > 0.6 ? "#0e0e0e" : "#262626");
  }
  return c;
}
const PRINTS: ((W: number, H: number) => HTMLCanvasElement)[] = [paintLighthouse, paintPeak];

/**
 * Which print the next tray brings out. Reset starts the tray over, and each fresh tray develops the next
 * print, so starting over shows a new picture.
 */
let nextPrint = 0;

/* ------------------------------------------------------------------ the tray (WebGL) */

const TRAY_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uTray;
uniform vec4 uPrint;
uniform float uRot;
uniform vec2 uRock;
uniform vec4 uEv[3];
uniform sampler2D uTex;
uniform sampler2D uDev;
// the room's dark, then the safelight dim, as it is, and on bright paper
uniform vec3 uBack, uDim, uLight, uBright;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y); }
float sdBox(vec2 p, vec2 b, float r){ vec2 d = abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }

vec3 ramp(float b){
  b = max(b, 0.);
  vec3 c = mix(uBack, uDim, smoothstep(0.,.34,b));
  c = mix(c, uLight, smoothstep(.3,.74,b));
  c = mix(c, uBright, smoothstep(.74,1.3,b));
  return c;
}

float height(vec2 q){
  float h = .0016*sin(dot(q, vec2(.83,.55))*12.3 + uTime*1.1)
          + .0013*sin(dot(q, vec2(-.42,.91))*15.7 - uTime*.95)
          + .0009*sin(dot(q, vec2(.97,-.24))*21.1 + uTime*1.45)
          + .0005*sin(dot(q, vec2(-.71,-.7))*29.3 - uTime*1.9);
  for (int i=0;i<3;i++){
    vec4 e = uEv[i];
    if (e.w <= 0.) continue;
    float age = e.z;
    vec2 dir = e.xy;
    float along = dot(q, dir);
    float across = dot(q, vec2(-dir.y, dir.x));
    float env = e.w * exp(-age*.85);
    h += env * .03 * cos(age*5.2) * along;
    h += env * .011 * sin(along*13. - age*7.5 + across*1.7) * smoothstep(0., .25, age);
    h += env * .006 * sin(across*19. + age*5.) * sin(along*9. - age*3.2);
  }
  return h;
}

void main(){
  float asp = uRes.x/uRes.y;
  vec2 p = (vUv-.5)*2.; p.x *= asp;
  vec2 pp = p; pp.y += .09;
  float persp = 1. + (.16 + uRock.x)*pp.y + uRock.y*pp.x;
  vec2 q = pp*persp; q.y *= 1.1;
  q.x += uRock.y*.35; q.y += uRock.x*.25;

  vec2 lamp = vec2(-asp*.8, 1.15);
  float lampD = length(p - lamp);
  float illum = .38 + .95*exp(-lampD*lampD*.3);

  float dOut = sdBox(q, uTray, .11);
  float rim = .075;
  float dIn = dOut + rim;

  float wood = vnoise(vec2(q.x*1.3, q.y*16.)) * .6 + vnoise(vec2(q.x*4., q.y*40.))*.4;
  float bench = .05 + .035*wood;
  float dSh = sdBox(q - vec2(.05,-.08), uTray, .11);
  bench *= mix(.25, 1., smoothstep(-.02, .2, dSh));
  vec3 col = ramp(bench*illum);
  col += uDim*1.37*exp(-lampD*1.7)*.35;

  if (dOut < 0.) {
    if (dIn > 0.) {
      float tr = clamp(dIn/rim, 0., 1.);
      float e = .004;
      vec2 g = vec2(sdBox(q+vec2(e,0.),uTray,.11)-sdBox(q-vec2(e,0.),uTray,.11),
                    sdBox(q+vec2(0.,e),uTray,.11)-sdBox(q-vec2(0.,e),uTray,.11));
      g = normalize(g + 1e-5);
      float bevel = sin(tr*3.14159);
      float face = pow(max(0., dot(g, normalize(vec2(-.55,.85)))), 2.);
      float inner = pow(max(0., dot(-g, normalize(vec2(-.55,.85)))), 2.);
      float b = .05 + .5*face*bevel*smoothstep(.2,.6,tr) + .35*inner*(1.-tr)*(1.-tr);
      b += .25*(1.-smoothstep(0.,.04,abs(tr-.55)))*face;
      col = ramp(b*illum);
    } else {
      float e = .006;
      float h0 = height(q);
      float hx = height(q+vec2(e,0.)), hx2 = height(q-vec2(e,0.));
      float hy = height(q+vec2(0.,e)), hy2 = height(q-vec2(0.,e));
      vec2 grad = vec2(hx-hx2, hy-hy2)/(2.*e);
      float lap = (hx+hx2+hy+hy2-4.*h0)/(e*e);
      vec2 qr = q - grad*.11;

      float ribs = .5+.5*sin(qr.y*58.);
      float b = .075 + .02*ribs;
      // the tray walls shade the bottom near the edge
      b *= mix(.55, 1., (1.-smoothstep(-.12, 0., dIn)));

      vec2 lp = qr - uPrint.xy;
      float cs = cos(uRot), sn = sin(uRot);
      lp = vec2(cs*lp.x - sn*lp.y, sn*lp.x + cs*lp.y);
      float dP = sdBox(lp, uPrint.zw, .006);
      b *= mix(.5, 1., smoothstep(-.005, .05, dP));
      if (dP < 0.) {
        vec2 puv = lp/uPrint.zw*.5+.5;
        float border = .06;
        vec2 iuv = (puv - border)/(1.-2.*border);
        float val = .97;
        if (iuv.x > 0. && iuv.y > 0. && iuv.x < 1. && iuv.y < 1.) {
          float lum = texture2D(uTex, iuv).r;
          float D = 1. - lum;
          vec2 duv = clamp(qr/(uTray-rim)*.5+.5, 0., 1.);
          float dv = texture2D(uDev, duv).r;
          dv += (vnoise(iuv*5.+3.) - .5)*.1*(1.-dv)*step(.01, dv);
          float vis = D * clamp(dv*1.8 - (1.-D)*.72, 0., 1.);
          val = .97 - vis*.94;
        }
        val -= .05*smoothstep(-.012, 0., dP);
        b = val;
      }
      b *= clamp(1. - lap*.035, .6, 1.5);
      b *= illum;
      col = ramp(b) * .93;
      // safelight reflection on the liquid surface
      vec2 rq = (q - uTray*vec2(-.52,.56))*vec2(1.,1.6) + grad*2.2;
      vec2 lampHalf = vec2(uTray.x*.15, uTray.x*.035);
      float dl = sdBox(rq, lampHalf, lampHalf.y*.9);
      float spec = 1.-smoothstep(-.004, .02, dl);
      col = mix(col, mix(uLight, uBright, .65), spec*.4);
      col += uLight*.66*(1.-smoothstep(0., uTray.x*.3, length(rq)))*.12;
      // meniscus glint at the wall
      col += uLight*.78*smoothstep(-.03, 0., dIn)*.35;
      col += uLight*.55*clamp(length(grad)*1.6, 0., .3);
    }
  }
  for (int i=0;i<16;i++){
    float fi = float(i);
    vec2 mp = vec2(fract(hash(vec2(fi,1.3)) + uTime*.006*(.4+hash(vec2(fi,2.1)))),
                   fract(hash(vec2(fi,7.7)) - uTime*.01*(.3+hash(vec2(fi,4.4)))));
    mp = (mp-.5)*2.; mp.x *= asp;
    float d = length(p-mp);
    col += mix(uLight, uBright, .4)*.22*exp(-d*d*6000.)*(.5+.5*sin(uTime*1.7+fi*2.3));
  }
  col *= (1.-smoothstep(.35, 2.4, length(p*vec2(.78,1.))));
  col += (hash(vUv*uRes + fract(uTime)*91.)-.5)*.022;
  gl_FragColor = vec4(col, 1.);
}`;

/* ------------------------------------------------------------------ the component */

interface Wave {
  /** Direction the liquid sloshes, its age in seconds and its strength. */
  dx: number;
  dy: number;
  age: number;
  amp: number;
}

function darkroomTray(kit: Kit, c: DarkroomTrayColors): KitApi {
  const { stage } = kit;
  const view = kit.canvasGL();
  const gl = view.gl;
  const prog = kit.quad(gl, TRAY_FRAG);
  // The safelight from dim to bright, for the shader.
  const back = kitGl(c.backdrop);
  const dim = kitGl(tone(c.safelight, 1.5, 0.467));
  const light = kitGl(c.safelight);
  const bright = kitGl(tone(c.safelight, 0.3, 1.03));

  // style + timer readout
  kit.css(
    "darkroom-tray-font",
    "@import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');"
  );
  kit.css(
    "darkroom-tray",
    `.kx-darkroom-timer{position:absolute;top:14px;right:14px;z-index:2;
      font:13px "Share Tech Mono",monospace;letter-spacing:.08em;color:var(--kx-darkroom-led);
      background:var(--kx-darkroom-box);border:1px solid var(--kx-darkroom-edge);border-radius:8px;padding:6px 10px;
      display:flex;gap:8px;align-items:center;text-shadow:0 0 8px var(--kx-darkroom-halo);pointer-events:none}
    .kx-darkroom-timer i{width:6px;height:6px;border-radius:50%;background:var(--kx-darkroom-dot);
      box-shadow:0 0 8px var(--kx-darkroom-dot);display:block}
    .kx-darkroom-label{position:absolute;left:14px;top:14px;z-index:2;
      font:11px "Share Tech Mono",monospace;letter-spacing:.16em;color:var(--kx-darkroom-label);pointer-events:none}`
  );
  // The readout's colours go on this tray's own stage: the stylesheet above is shared by every tray on the page.
  const dotCol = tone(c.timer, 1.15, 1);
  const vars: [string, string][] = [
    ["--kx-darkroom-led", c.timer],
    ["--kx-darkroom-dot", dotCol],
    ["--kx-darkroom-edge", kitAlpha(dotCol, 0.28)],
    ["--kx-darkroom-halo", kitAlpha(tone(c.timer, 1.3, 1), 0.7)],
    ["--kx-darkroom-box", kitAlpha(tone(c.timer, 3, 0.12), 0.6)],
    ["--kx-darkroom-label", kitAlpha(c.timer, 0.55)],
  ];
  vars.forEach(([k, v]) => stage.style.setProperty(k, v));
  stage.style.cursor = "pointer";
  kit.cleanup(() => {
    stage.style.cursor = "";
    vars.forEach(([k]) => stage.style.removeProperty(k));
  });
  const timer = kit.el("div", "kx-darkroom-timer");
  const dot = kit.el("i", undefined, timer);
  const tspan = kit.el("span", undefined, timer);
  tspan.textContent = "DEV 00:00";
  const label = kit.el("div", "kx-darkroom-label");
  label.textContent = "SAFELIGHT ON";

  // print texture
  const printIdx = nextPrint % PRINTS.length;
  const printTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, printTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, PRINTS[printIdx](1024, 768));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // development map
  const GW = 32,
    GH = 24;
  const dev = new Float32Array(GW * GH);
  const devU8 = new Uint8Array(GW * GH);
  const cellNoise = noise(GW, GH, 77, 2, 3);
  const devTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, devTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  let TX = 1,
    TY = 0.8;
  const RIM = 0.075;
  let printHalf: [number, number] = [0.6, 0.45];
  const printPos: [number, number] = [0.02, -0.01];
  const printRot = -0.045;
  view.onResize((v) => {
    const asp = v.w / v.h;
    TX = Math.min(asp * 0.84, 0.8 * 1.42);
    TY = Math.min(0.8, TX / 0.92);
    const ix = TX - RIM,
      iy = TY - RIM;
    const phx = Math.min(ix * 0.8, iy * 0.8 * (4 / 3));
    printHalf = [phx, phx * 0.75];
  });

  let events: Wave[] = [];
  let rock: [number, number] = [0, 0];
  let elapsed = 0;
  let ran = false;
  // Only develop while the tray is mostly on screen, so the print doesn't finish before you get to it.
  let inView = false;
  const io = new IntersectionObserver(([e]) => (inView = e.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] });
  io.observe(stage);
  kit.cleanup(() => io.disconnect());

  const toPlane = (px: number, py: number): [number, number] => {
    const asp = view.w / view.h;
    const x = (px / view.w - 0.5) * 2 * asp;
    const y = (0.5 - py / view.h) * 2 + 0.09;
    const persp = 1 + (0.16 + rock[0]) * y + rock[1] * x;
    return [x * persp + rock[1] * 0.35, y * persp * 1.1 + rock[0] * 0.25];
  };
  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    const r = stage.getBoundingClientRect();
    const [qx, qy] = toPlane(e.clientX - r.left, e.clientY - r.top);
    let dx = -qx,
      dy = -qy;
    const l = Math.hypot(dx, dy);
    if (l < 0.08) {
      const a = Math.random() * Math.PI * 2;
      dx = Math.cos(a);
      dy = Math.sin(a);
    } else {
      dx /= l;
      dy /= l;
    }
    events.push({ dx, dy, age: 0, amp: 1 });
    if (events.length > 3) events.shift();
  });

  const evBuf = new Float32Array(12);
  return {
    frame(t, dt) {
      ran = true;
      const devDt = inView ? dt : 0;
      elapsed += devDt;
      for (const e of events) e.age += dt;
      events = events.filter((e) => e.age < 7);
      rock = [0, 0];
      for (const e of events) {
        const env = e.amp * Math.exp(-e.age * 1.5);
        rock[0] += env * Math.sin(e.age * 5.2) * e.dy * 0.05;
        rock[1] += env * Math.sin(e.age * 5.2) * e.dx * 0.04;
      }
      // develop: base pace (about 6s) plus agitation where waves pass
      const ix = TX - RIM,
        iy = TY - RIM;
      let sum = 0;
      for (let j = 0; j < GH; j++) {
        for (let i = 0; i < GW; i++) {
          const k = j * GW + i;
          const qx = ((i + 0.5) / GW) * 2 * ix - ix;
          const qy = ((j + 0.5) / GH) * 2 * iy - iy;
          let ag = 0;
          for (const e of events) {
            const along = qx * e.dx + qy * e.dy;
            const env = e.amp * Math.exp(-e.age * 0.85);
            ag +=
              env * (0.55 + 0.45 * Math.sin(along * 13 - e.age * 7.5)) +
              env * Math.abs(Math.cos(e.age * 5.2) * along) * 0.6;
          }
          const rate = (1 / 6.2) * (0.8 + cellNoise[k] * 0.4) * (1 + 2.6 * Math.min(1.5, ag));
          dev[k] = Math.min(1, dev[k] + rate * devDt);
          devU8[k] = dev[k] * 255;
          sum += dev[k];
        }
      }
      const mean = sum / (GW * GH);
      gl.bindTexture(gl.TEXTURE_2D, devTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, GW, GH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, devU8);

      const secs = Math.floor(elapsed);
      const txt = mean > 0.995 ? "DEV DONE" : `DEV 00:${String(Math.min(59, secs)).padStart(2, "0")}`;
      if (tspan.textContent !== txt) tspan.textContent = txt;
      dot.style.opacity = String(mean > 0.995 ? 1 : 0.35 + 0.65 * (Math.sin(t * 6) > 0 ? 1 : 0));

      events.forEach((e, i) => {
        evBuf[i * 4] = e.dx;
        evBuf[i * 4 + 1] = e.dy;
        evBuf[i * 4 + 2] = e.age;
        evBuf[i * 4 + 3] = e.amp;
      });
      for (let i = events.length; i < 3; i++) evBuf[i * 4 + 3] = 0;

      gl.viewport(0, 0, view.canvas.width, view.canvas.height);
      gl.useProgram(prog.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, printTex);
      gl.uniform1i(prog.u("uTex"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, devTex);
      gl.uniform1i(prog.u("uDev"), 1);
      gl.uniform2f(prog.u("uRes"), view.canvas.width, view.canvas.height);
      gl.uniform1f(prog.u("uTime"), t);
      gl.uniform2f(prog.u("uTray"), TX, TY);
      gl.uniform4f(prog.u("uPrint"), printPos[0], printPos[1], printHalf[0], printHalf[1]);
      gl.uniform1f(prog.u("uRot"), printRot);
      gl.uniform2f(prog.u("uRock"), rock[0], rock[1]);
      gl.uniform4fv(prog.u("uEv"), evBuf);
      gl.uniform3f(prog.u("uBack"), ...back);
      gl.uniform3f(prog.u("uDim"), ...dim);
      gl.uniform3f(prog.u("uLight"), ...light);
      gl.uniform3f(prog.u("uBright"), ...bright);
      prog.draw();
      gl.activeTexture(gl.TEXTURE0);
    },
    destroy() {
      // A tray that actually ran hands the next one the other print (React's dev double mount doesn't count).
      if (ran) nextPrint = printIdx + 1;
      events = [];
    },
  };
}

export default DarkroomTray;
