"use client";

/**
 * LouvreBlinds — Window slats that tilt open in a wave, laying stripes of sunlight over the card behind.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#shutter-card
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitLerp, kitMount, kitRand, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const louvreBlindsColors = {
  /** The wall around the window, and the recess the blind hangs in. */
  wall: "#4a3127",
  /** The slats and the two rails. */
  wood: "#c58c55",
  /** The postcard's paper, under the picture. */
  paper: "#f4ebda",
  /** The sunlight through the gaps: the stripes, the dust in them and the warm glow on the wall. */
  sun: "#ffb060",
};
export type LouvreBlindsColors = typeof louvreBlindsColors;

export interface LouvreBlindsProps {
  /** The postcard's title, under the picture. */
  title?: string;
  /** The small line under the title. */
  caption?: string;
  /** Change any of its colours; the rest keep their defaults (see louvreBlindsColors). */
  colors?: Partial<LouvreBlindsColors>;
  /** Extra class names for the wrapper. */
  className?: string;
  /** Extra styles for the wrapper (it fills its parent by default). */
  style?: CSSProperties;
}

export function LouvreBlinds({
  title = "Golden Hour",
  caption = "Late light on the coast  ·  18:42",
  colors,
  className,
  style,
}: LouvreBlindsProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...louvreBlindsColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as LouvreBlindsColors;
    return kitMount(el, (kit) => louvreBlinds(kit, { title, caption, colors: c }));
  }, [title, caption, palette]);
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
const rr = (x: Ctx, X: number, Y: number, W: number, H: number, R: number) => {
  x.beginPath();
  x.moveTo(X + R, Y);
  x.arcTo(X + W, Y, X + W, Y + H, R);
  x.arcTo(X + W, Y + H, X, Y + H, R);
  x.arcTo(X, Y + H, X, Y, R);
  x.arcTo(X, Y, X + W, Y, R);
  x.closePath();
};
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

/* ------------------------------------------------------------------ the postcard and the slats */

function paintPostcard(W: number, H: number, title: string, caption: string, paper: string) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(41);
  const ph = Math.round(H * 0.72),
    hz = ph * 0.6;
  x.fillStyle = lin(x, 0, 0, 0, hz, [
    [0, "#d9744f"],
    [0.45, "#f3a265"],
    [1, "#ffe0a6"],
  ]);
  x.fillRect(0, 0, W, hz + 1);
  const sx = W * 0.7,
    sy = hz - ph * 0.1;
  x.fillStyle = rad(x, sx, sy, W * 0.55, [
    [0, "rgba(255,245,200,0.95)"],
    [0.18, "rgba(255,210,140,0.4)"],
    [1, "rgba(255,190,120,0)"],
  ]);
  x.fillRect(0, 0, W, hz);
  x.fillStyle = "#fff8de";
  x.beginPath();
  x.arc(sx, sy, ph * 0.055, 0, 7);
  x.fill();
  x.drawImage(cloudLayer(200, 60, 12, [255, 196, 150], 0.56, 0.8, 0.55, 4), 0, ph * 0.04, W, ph * 0.32);
  const isl = ridge(r, 6, [hz, hz * 0.95, hz * 0.88, hz * 0.92, hz * 0.97, hz], ph * 0.04, 0.5);
  ridgePath(x, isl, W * 0.04, W * 0.42, hz + 1);
  x.fillStyle = "rgba(150,90,100,0.75)";
  x.fill();
  x.fillStyle = lin(x, 0, hz, 0, ph, [
    [0, "#3f8a90"],
    [0.4, "#1f6470"],
    [1, "#0f3c4a"],
  ]);
  x.fillRect(0, hz, W, ph - hz);
  for (let i = 0; i < 160; i++) {
    const t = i / 160;
    const yy = hz + 2 + Math.pow(t, 1.3) * (ph - hz);
    const ww = W * (0.01 + r() * 0.05) * (0.6 + t * 2);
    x.fillStyle = `rgba(255,${(210 + r() * 40) | 0},150,${(1 - t) * 0.7 + 0.1})`;
    x.fillRect(sx + (r() - 0.5) * W * 0.06 * (1 + t * 3) - ww / 2, yy, ww, 1 + t * 2.5);
  }
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(255,230,200,${0.05 + r() * 0.08})`;
    x.fillRect(r() * W, hz + Math.pow(r(), 1.3) * (ph - hz), W * (0.03 + r() * 0.1), 1.3);
  }
  // sailboat
  const bx = W * 0.3,
    by = hz + ph * 0.07;
  x.fillStyle = "#fff6ea";
  x.beginPath();
  x.moveTo(bx, by - ph * 0.16);
  x.lineTo(bx + W * 0.04, by - ph * 0.01);
  x.lineTo(bx, by - ph * 0.01);
  x.closePath();
  x.fill();
  x.fillStyle = "#f1dcc6";
  x.beginPath();
  x.moveTo(bx - 2, by - ph * 0.13);
  x.lineTo(bx - 2, by - ph * 0.015);
  x.lineTo(bx - W * 0.028, by - ph * 0.015);
  x.closePath();
  x.fill();
  x.fillStyle = "#3a2a30";
  x.beginPath();
  x.moveTo(bx - W * 0.035, by - ph * 0.01);
  x.lineTo(bx + W * 0.05, by - ph * 0.01);
  x.lineTo(bx + W * 0.04, by + ph * 0.012);
  x.lineTo(bx - W * 0.028, by + ph * 0.012);
  x.closePath();
  x.fill();
  x.fillStyle = "rgba(255,240,220,0.35)";
  x.fillRect(bx - W * 0.03, by + ph * 0.016, W * 0.07, 2);
  x.strokeStyle = "rgba(70,40,40,0.8)";
  x.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const gx = W * (0.5 + i * 0.05),
      gy = ph * (0.18 + i * 0.04),
      gs = W * 0.012;
    x.beginPath();
    x.moveTo(gx - gs, gy - gs * 0.3);
    x.quadraticCurveTo(gx - gs * 0.4, gy - gs * 0.8, gx, gy);
    x.quadraticCurveTo(gx + gs * 0.4, gy - gs * 0.8, gx + gs, gy - gs * 0.3);
    x.stroke();
  }
  // paper
  x.fillStyle = paper;
  x.fillRect(0, ph, W, H - ph);
  x.fillStyle = "rgba(120,90,60,0.12)";
  x.fillRect(0, ph, W, 3);
  const pad = W * 0.06;
  x.fillStyle = "#2c2320";
  x.font = `700 ${Math.round(H * 0.095)}px Fraunces, Georgia, serif`;
  x.textBaseline = "alphabetic";
  x.textAlign = "left";
  x.fillText(title, pad, ph + (H - ph) * 0.56);
  x.fillStyle = "#8a7563";
  x.font = `500 ${Math.round(H * 0.034)}px Inter, sans-serif`;
  x.fillText(caption, pad, ph + (H - ph) * 0.82);
  // stamp + postmark
  const stx = W - pad - H * 0.13,
    sty = ph + (H - ph) * 0.18,
    sw = H * 0.13,
    sh = H * 0.16;
  x.fillStyle = kitShade(paper, -0.05);
  x.fillRect(stx, sty, sw, sh);
  x.strokeStyle = "#c46a4a";
  x.lineWidth = 2;
  x.setLineDash([4, 3]);
  x.strokeRect(stx + 4, sty + 4, sw - 8, sh - 8);
  x.setLineDash([]);
  x.fillStyle = "#c46a4a";
  x.font = `700 ${Math.round(sh * 0.3)}px "Space Grotesk", sans-serif`;
  x.textAlign = "center";
  x.fillText("KX", stx + sw / 2, sty + sh * 0.62);
  x.strokeStyle = "rgba(60,50,80,0.45)";
  x.lineWidth = 2;
  x.beginPath();
  x.arc(stx - sw * 0.25, sty + sh * 0.5, sh * 0.42, 0, 7);
  x.stroke();
  for (let k = 0; k < 3; k++) {
    x.beginPath();
    const yy = sty + sh * (0.3 + k * 0.2);
    x.moveTo(stx - sw * 1.4, yy);
    for (let q = 0; q <= 20; q++) x.lineTo(stx - sw * 1.4 + (q / 20) * sw * 1.1, yy + Math.sin(q * 0.9) * 3);
    x.stroke();
  }
  return c;
}

function woodSlat(W: number, H: number, wood: string) {
  const c = mk(W, H),
    x = ctx2d(c),
    r = kitRand(5);
  const grain = kitShade(wood, -0.44),
    sheen = kitShade(wood, 0.55);
  x.fillStyle = lin(x, 0, 0, 0, H, [
    [0, kitShade(wood, 0.15)],
    [0.5, wood],
    [1, kitShade(wood, -0.15)],
  ]);
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const y = r() * H,
      a = 0.05 + r() * 0.12;
    x.strokeStyle = r() < 0.6 ? kitAlpha(grain, a) : kitAlpha(sheen, a * 0.8);
    x.lineWidth = 0.6 + r() * 1.4;
    x.beginPath();
    x.moveTo(0, y);
    const ph = r() * 10,
      amp = 0.6 + r() * 1.6,
      fr = 0.004 + r() * 0.01;
    for (let X = 0; X <= W; X += 16) x.lineTo(X, y + Math.sin(X * fr + ph) * amp);
    x.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const kx = r() * W,
      ky = H * (0.3 + r() * 0.4);
    x.strokeStyle = kitAlpha(kitShade(wood, -0.5), 0.25);
    x.lineWidth = 1;
    x.beginPath();
    x.ellipse(kx, ky, 8 + r() * 10, H * 0.18, 0, 0, 7);
    x.stroke();
  }
  return c;
}

/* ------------------------------------------------------------------ the component */

interface Mote {
  x: number;
  y: number;
  s: number;
  vx: number;
  vy: number;
  ph: number;
}

function louvreBlinds(kit: Kit, opts: { title: string; caption: string; colors: LouvreBlindsColors }): KitApi {
  const { stage } = kit;
  const c = opts.colors;
  // Shades of each colour, worked out once.
  const wallLow = kitShade(c.wall, -0.5),
    recess = kitShade(c.wall, -0.43);
  const woodHi = kitShade(c.wood, 0.75),
    woodLo = kitShade(c.wood, -0.8),
    woodShade = kitShade(c.wood, -0.9),
    woodEdge = kitShade(c.wood, -0.44);
  const sunOnWood = kitShade(c.sun, 0.1),
    dust = kitShade(c.sun, 0.65);
  // The postcard's title is set in Fraunces.
  kit.css(
    "louvre-blinds-font",
    "@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&display=swap');"
  );
  const view = kit.canvas2d();
  const ctx = view.ctx;
  const paint = () => paintPostcard(1000, 800, opts.title, opts.caption, c.paper);
  let post = paint();
  // Repaint the postcard once its fonts are in. The Fraunces stylesheet arrives asynchronously, so keep
  // asking until the face exists.
  let dead = false;
  const waitFonts = (tries: number) => {
    if (!document.fonts) return;
    Promise.all([
      document.fonts.load('700 40px "Fraunces"'),
      document.fonts.load('500 20px "Inter"'),
      document.fonts.load('700 20px "Space Grotesk"'),
    ]).then(
      ([fraunces]) => {
        if (dead) return;
        if (!fraunces.length && tries > 0) kit.timeout(() => waitFonts(tries - 1), 150);
        else post = paint();
      },
      () => undefined
    );
  };
  waitFonts(40);
  const wood = woodSlat(1400, 44, c.wood);
  const plaster = (() => {
    const S = 220,
      n = noise(S, S, 23, 10, 4),
      c = mk(S, S),
      x = ctx2d(c),
      img = x.createImageData(S, S);
    for (let i = 0; i < n.length; i++) {
      const v = n[i] * 255;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 16;
    }
    x.putImageData(img, 0, 0);
    return c;
  })();

  let W = 1,
    H = 1,
    dpr = 1;
  const card = { x: 0, y: 0, w: 1, h: 1 };
  let N = 14,
    spacing = 20;
  let pat: CanvasPattern | null = null;
  const lightC = mk(2, 2),
    litC = mk(2, 2),
    warmC = mk(2, 2);
  const lx = ctx2d(lightC),
    lc = ctx2d(litC),
    wc = ctx2d(warmC);
  view.onResize((v) => {
    W = v.w;
    H = v.h;
    dpr = v.dpr;
    const ch = Math.min(H * 0.74, (W * 0.74) / 1.25);
    card.h = ch;
    card.w = ch * 1.25;
    card.x = (W - card.w) / 2;
    card.y = (H - card.h) / 2 + 6;
    N = Math.max(8, Math.round(card.h / 21));
    spacing = card.h / N;
    for (const c of [lightC, litC, warmC]) {
      c.width = Math.max(1, Math.round(card.w * dpr));
      c.height = Math.max(1, Math.round(card.h * dpr));
    }
    pat = ctx.createPattern(plaster, "repeat");
  });

  let hover = false,
    P = 0,
    tilt = 1.35,
    tiltTarget = 1.35,
    touchOpen = false;
  const setTilt = (py: number) => {
    const yn = kitClamp((py - card.y) / card.h);
    // Top of the card: slats edge-on (fully open). Bottom: still clearly open (~60°), never back to shut.
    tiltTarget = kitLerp(1.57, 1.05, yn);
  };
  const rel = (e: PointerEvent): [number, number] => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  kit.on<PointerEvent>(stage, "pointerenter", (e) => {
    if (e.pointerType === "mouse") {
      hover = true;
      setTilt(rel(e)[1]);
    }
  });
  kit.on<PointerEvent>(stage, "pointerleave", (e) => {
    if (e.pointerType === "mouse") hover = false;
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    if (e.pointerType === "mouse" || e.buttons) setTilt(rel(e)[1]);
  });
  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    if (e.pointerType !== "mouse") {
      touchOpen = !touchOpen;
      hover = touchOpen;
      setTilt(rel(e)[1]);
    }
  });

  const motes: Mote[] = Array.from({ length: 34 }, (_, i) => {
    const r = kitRand(i * 13 + 5);
    return { x: r(), y: r(), s: 0.6 + r() * 1.4, vx: (r() - 0.5) * 0.01, vy: -0.004 - r() * 0.01, ph: r() * 6 };
  });

  const SHEAR = -0.16;
  return {
    frame(t, dt) {
      P = kitClamp(P + (hover ? 1 : -1) * dt * 1.15);
      tilt = kitSmooth(tilt, tiltTarget, 7, dt);
      const angles: number[] = [];
      for (let i = 0; i < N; i++) {
        const start = (i / N) * 0.55;
        const e = easeInOut((P - start) / 0.45);
        angles.push(tilt * e);
      }

      // ---- wall
      ctx.fillStyle = lin(ctx, 0, 0, 0, H, [
        [0, c.wall],
        [1, wallLow],
      ]);
      ctx.fillRect(0, 0, W, H);
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.fillStyle = rad(ctx, card.x + card.w / 2, card.y + card.h / 2, Math.max(W, H) * 0.7, [
        [0, kitAlpha(c.sun, 0.12)],
        [1, "rgba(0,0,0,0.35)"],
      ]);
      ctx.fillRect(0, 0, W, H);

      // window recess
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 26 * dpr;
      ctx.shadowOffsetY = 10 * dpr;
      rr(ctx, card.x - 12, card.y - 22, card.w + 24, card.h + 36, 8);
      ctx.fillStyle = recess;
      ctx.fill();
      ctx.restore();
      rr(ctx, card.x - 12, card.y - 22, card.w + 24, card.h + 36, 8);
      ctx.strokeStyle = kitAlpha(kitShade(c.sun, 0.4), 0.1);
      ctx.lineWidth = 1;
      ctx.stroke();

      // ---- light mask (stripes of sun through the gaps, sheared)
      lx.setTransform(1, 0, 0, 1, 0, 0);
      lx.clearRect(0, 0, lightC.width, lightC.height);
      const cxL = card.w / 2;
      lx.setTransform(dpr, SHEAR * dpr, 0, dpr, 0, -SHEAR * cxL * dpr);
      const stripes: [number, number, number][] = [];
      for (let i = -1; i < N; i++) {
        const a0 = angles[Math.max(0, i)],
          a1 = i + 1 < N ? angles[i + 1] : angles[i];
        const I = Math.pow(Math.sin(Math.min(a0, a1) || 0), 1.3);
        if (I < 0.01) continue;
        const yc = (i + 1) * spacing + spacing * 0.32;
        const w = spacing * I * 0.78;
        const e = 3.5 + spacing * 0.08;
        stripes.push([yc, w / 2 + e * 0.5, I]);
        const g = lx.createLinearGradient(0, yc - w / 2 - e, 0, yc + w / 2 + e);
        const f = e / (w + 2 * e);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(f, `rgba(255,255,255,${I})`);
        g.addColorStop(1 - f, `rgba(255,255,255,${I})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        lx.fillStyle = g;
        lx.fillRect(-card.w * 0.3, yc - w / 2 - e, card.w * 1.6, w + 2 * e);
      }
      // lit card = card image masked by the stripes
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.globalCompositeOperation = "source-over";
      lc.clearRect(0, 0, litC.width, litC.height);
      lc.drawImage(lightC, 0, 0);
      lc.globalCompositeOperation = "source-in";
      lc.drawImage(post, 0, 0, litC.width, litC.height);
      wc.setTransform(1, 0, 0, 1, 0, 0);
      wc.globalCompositeOperation = "source-over";
      wc.clearRect(0, 0, warmC.width, warmC.height);
      wc.drawImage(lightC, 0, 0);
      wc.globalCompositeOperation = "source-in";
      wc.fillStyle = c.sun;
      wc.fillRect(0, 0, warmC.width, warmC.height);

      // ---- card in the shade, then the sun
      ctx.save();
      ctx.beginPath();
      ctx.rect(card.x, card.y, card.w, card.h);
      ctx.clip();
      ctx.drawImage(post, card.x, card.y, card.w, card.h);
      ctx.fillStyle = "rgba(26,12,20,0.72)";
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.drawImage(litC, card.x, card.y, card.w, card.h);
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = 0.4;
      ctx.drawImage(warmC, card.x, card.y, card.w, card.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      // soft contact shadow under each slat
      for (let i = 0; i < N; i++) {
        const a = angles[i];
        const ph = spacing * 1.14 * Math.cos(a);
        const yb = card.y + (i + 0.5) * spacing + ph / 2;
        const sh = spacing * 0.55 * Math.sin(a);
        if (sh < 0.5) continue;
        ctx.fillStyle = lin(ctx, 0, yb, 0, yb + sh, [
          [0, `rgba(10,4,2,${0.4 * Math.sin(a)})`],
          [1, "rgba(10,4,2,0)"],
        ]);
        ctx.fillRect(card.x, yb, card.w, sh);
      }
      // dust in the sunbeams
      for (const m of motes) {
        m.x = (m.x + m.vx * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + 1) % 1;
        const px = m.x * card.w,
          py = m.y * card.h;
        const yy = py + (px - cxL) * SHEAR;
        let lit = 0;
        for (const [yc, hw, I] of stripes) if (Math.abs(yy - yc) < hw) lit = Math.max(lit, I);
        if (lit < 0.05) continue;
        ctx.fillStyle = kitAlpha(dust, lit * (0.45 + 0.35 * Math.sin(t * 2 + m.ph)));
        ctx.beginPath();
        ctx.arc(card.x + px + Math.sin(t * 0.7 + m.ph) * 3, card.y + py, m.s, 0, 7);
        ctx.fill();
      }
      ctx.restore();

      // ---- slats
      const over = 8;
      for (let i = 0; i < N; i++) {
        const a = angles[i];
        const yc = card.y + (i + 0.5) * spacing;
        const ph = Math.max(0, spacing * 1.14 * Math.cos(a));
        const th = 2.4 * Math.sin(a) + 0.6;
        const top = yc - ph / 2;
        // thickness (edge) below the face
        ctx.fillStyle = woodEdge;
        ctx.fillRect(card.x - over, top + ph - 0.5, card.w + over * 2, th);
        if (ph > 0.4) {
          ctx.drawImage(wood, 0, 0, wood.width, wood.height, card.x - over, top, card.w + over * 2, ph);
          ctx.fillStyle = lin(ctx, 0, top, 0, top + ph, [
            [0, kitAlpha(woodHi, 0.22)],
            [0.45, kitAlpha(woodHi, 0)],
            [1, kitAlpha(woodLo, 0.32)],
          ]);
          ctx.fillRect(card.x - over, top, card.w + over * 2, ph);
          // the more it tilts, the more of the sunlit top face we see
          ctx.fillStyle = kitAlpha(sunOnWood, 0.18 * Math.sin(a));
          ctx.fillRect(card.x - over, top, card.w + over * 2, ph);
          // closed slats sit in shade
          ctx.fillStyle = kitAlpha(woodShade, 0.28 * (1 - Math.sin(a)));
          ctx.fillRect(card.x - over, top, card.w + over * 2, ph);
        }
        ctx.fillStyle = kitAlpha(woodHi, 0.35 + 0.4 * Math.sin(a));
        ctx.fillRect(card.x - over, top, card.w + over * 2, 1);
      }
      // ladder cords
      for (const fx of [0.16, 0.84]) {
        const X = card.x + card.w * fx;
        ctx.strokeStyle = "rgba(240,228,206,0.85)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(X - 3, card.y - 8);
        ctx.lineTo(X - 3, card.y + card.h + 6);
        ctx.moveTo(X + 3, card.y - 8);
        ctx.lineTo(X + 3, card.y + card.h + 6);
        ctx.stroke();
        ctx.lineWidth = 1;
        for (let i = 0; i < N; i++) {
          const a = angles[i];
          const yc = card.y + (i + 0.5) * spacing;
          const ph = spacing * 1.14 * Math.cos(a);
          ctx.beginPath();
          ctx.moveTo(X - 3, yc - ph / 2);
          ctx.lineTo(X + 3, yc + ph / 2);
          ctx.stroke();
        }
      }
      // head rail + bottom rail
      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 10 * dpr;
      ctx.shadowOffsetY = 4 * dpr;
      rr(ctx, card.x - 14, card.y - 20, card.w + 28, 17, 4);
      ctx.fillStyle = lin(ctx, 0, card.y - 20, 0, card.y - 3, [
        [0, kitShade(c.wood, 0.15)],
        [1, kitShade(c.wood, -0.22)],
      ]);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = kitAlpha(kitShade(c.wood, 0.8), 0.45);
      ctx.fillRect(card.x - 12, card.y - 19, card.w + 24, 1);
      rr(ctx, card.x - 10, card.y + card.h + 2, card.w + 20, 9, 3);
      ctx.fillStyle = lin(ctx, 0, card.y + card.h + 2, 0, card.y + card.h + 11, [
        [0, c.wood],
        [1, kitShade(c.wood, -0.3)],
      ]);
      ctx.fill();
      // tilt wand
      const wx = card.x + card.w + 4,
        wy = card.y - 6,
        wl = card.h * 0.46;
      const tw = Math.sin(tilt * 2) * 1.5;
      ctx.fillStyle = lin(ctx, wx - 3, 0, wx + 3, 0, [
        [0, "rgba(255,255,255,0.15)"],
        [kitClamp(0.5 + tw * 0.25), "rgba(255,255,255,0.7)"],
        [1, "rgba(255,255,255,0.12)"],
      ]);
      rr(ctx, wx - 2.5, wy, 5, wl, 2.5);
      ctx.fill();
      ctx.fillStyle = "#e8d9c0";
      ctx.beginPath();
      ctx.arc(wx, wy + wl + 4, 4, 0, 7);
      ctx.fill();
    },
    destroy() {
      dead = true;
    },
  };
}

export default LouvreBlinds;
