"use client";

/**
 * GoldFoilTicket — A prize ticket under metallic gold foil that catches the light; scratch it off and the rest falls away with confetti.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#scratch-card
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitMix, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const goldFoilTicketColors = {
  /** The dark backdrop behind the ticket. */
  backdrop: "#17111d",
  /** The ticket's card stock. */
  paper: "#f3e9d2",
  /** The scratch-off foil, and the gold printing that goes with it. */
  foil: "#d9a943",
  /** The band across the top of the ticket. */
  banner: "#7e1d3a",
  /** The three lucky-seven badges under the foil. */
  badges: "#c81d42",
};
export type GoldFoilTicketColors = typeof goldFoilTicketColors;

export interface GoldFoilTicketProps {
  /** The prize printed under the foil, after "YOU WIN". */
  prize?: string;
  /** Change any of its colours; the rest keep their defaults (see goldFoilTicketColors). */
  colors?: Partial<GoldFoilTicketColors>;
  /** Called once, when enough foil is scratched off and the rest falls away. */
  onReveal?: () => void;
  className?: string;
  style?: CSSProperties;
}

export function GoldFoilTicket({ prize = "$1,000", colors, onReveal, className, style }: GoldFoilTicketProps) {
  const ref = useRef<HTMLDivElement>(null);
  const revealCb = useRef(onReveal);
  revealCb.current = onReveal;
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...goldFoilTicketColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as GoldFoilTicketColors;
    return kitMount(el, (kit) => goldFoilTicket(kit, { prize, colors: c, onReveal: () => revealCb.current?.() }));
  }, [prize, palette]);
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

/** Fraunces isn't a system font, and the foil's lettering wants Inter's heaviest weight: both load from Google Fonts. */
const FONT_CSS =
  "@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Inter:wght@500;600;800&family=Space+Grotesk:wght@700&display=swap');";
const FONT_SPECS = ['700 30px "Fraunces"', '500 12px "Inter"', '600 12px "Inter"', '800 12px "Inter"', '700 20px "Space Grotesk"'];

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

/** A tone of a colour that keeps its hue: p below 1 lifts it toward white, above 1 deepens it; k then scales it. */
function tone(hex: string, p: number, k = 1): string {
  const [r, g, b] = kitRgb(hex);
  const f = (v: number) => 255 * k * Math.pow(v / 255, p);
  return kitHex(f(r), f(g), f(b));
}

function offscreen(w: number, h: number, dpr: number): Off {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("GoldFoilTicket: no 2D canvas");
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
}

const COIN_CURSOR = (() => {
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><defs><radialGradient id='g' cx='38%' cy='32%' r='70%'>" +
    "<stop offset='0' stop-color='#ffffff'/><stop offset='.5' stop-color='#d3d6de'/><stop offset='1' stop-color='#7a7f8b'/></radialGradient></defs>" +
    "<circle cx='16' cy='17' r='11' fill='rgba(0,0,0,.35)'/><circle cx='16' cy='16' r='11' fill='url(#g)' stroke='#5d626d' stroke-width='1.2'/>" +
    "<circle cx='16' cy='16' r='7.6' fill='none' stroke='#9097a3' stroke-width='1'/></svg>";
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 16 16, crosshair`;
})();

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
  tx: number;
  ty: number;
  tw: number;
  th: number;
  s: number;
  stubW: number;
  mainX: number;
  mainW: number;
  bandH: number;
  pad: number;
  fine: number;
  win: Rect;
  glints: { u: number; v: number; k: number }[];
  badges: { x: number; y: number; r: number }[];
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
  life: number;
  max: number;
}

interface Confetto {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  w: number;
  h: number;
  color: string;
  ph: number;
  fs: number;
  life: number;
  round: boolean;
}

function goldFoilTicket(kit: Kit, opts: { prize: string; colors: GoldFoilTicketColors; onReveal: () => void }): KitApi {
  const pal = opts.colors;
  // Every gold below is a tone of the foil, so a new foil colour recolours all of it.
  const gold = (p: number, k = 1) => tone(pal.foil, p, k);
  const glow = gold(0.22, 1.04);
  const peak = gold(0.08, 1.03);
  const sheenDark = gold(1.44, 0.73);
  const fleckDark = gold(1.38, 0.68);
  const fleckLight = gold(0.32, 1.03);
  const fleckShades = Array.from({ length: 12 }, (_, i) => kitMix(fleckDark, fleckLight, i / 11));
  const stage = kit.stage;
  const view = kit.canvas2d();
  const ctx = view.ctx;
  const coat = new Coating(120);
  const rng = kitRand(1234);
  // Set by layout(), which onResize runs right away.
  let L: Layout;
  let base: Off;
  let foil: Off;
  let layer: Off;
  let done = false;
  let doneT = 0;
  let clock = 0;
  let fall: { c: HTMLCanvasElement; t: number } | null = null;
  const flecks: Fleck[] = [];
  const confetti: Confetto[] = [];
  let sheen = 0.5;
  const ptr = { x: 0, y: 0, inside: false };
  let scratching = false;
  let pid: number | null = null;
  let last: [number, number] = [0, 0];
  let lastT = 0;

  stage.style.cursor = COIN_CURSOR;

  const goldGrad = (c: CanvasRenderingContext2D, x0: number, x1: number) => {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, gold(0.38, 1.04));
    g.addColorStop(0.3, gold(0.99, 0.97));
    g.addColorStop(0.55, gold(0.32, 1.04));
    g.addColorStop(0.8, gold(1.16, 0.9));
    g.addColorStop(1, gold(0.51, 1.02));
    return g;
  };

  function layout() {
    const W = view.w;
    const H = view.h;
    const dpr = view.dpr;
    let tw = Math.min(W - 36, 480);
    let th = tw * 0.6;
    if (th > H - 60) {
      th = H - 60;
      tw = th / 0.6;
    }
    const tx = Math.round((W - tw) / 2);
    const ty = Math.round((H - th) / 2);
    const s = tw / 480;
    const stubW = tw * 0.2;
    const mainX = tx + stubW;
    const mainW = tw - stubW;
    const bandH = th * 0.25;
    const pad = mainW * 0.06;
    const fine = th * 0.11;
    const winY = ty + bandH + pad * 0.7;
    const win: Rect = { x: mainX + pad, y: winY, w: mainW - pad * 2, h: ty + th - fine - winY };
    const glintRng = kitRand(77);
    const glints = Array.from({ length: 16 }, () => ({ u: glintRng(), v: glintRng(), k: 0.5 + glintRng() }));
    L = { W, H, dpr, tx, ty, tw, th, s, stubW, mainX, mainW, bandH, pad, fine, win, glints, badges: [] };
    base = offscreen(W, H, dpr);
    drawTicket(base.ctx);
    foil = offscreen(win.w, win.h, dpr);
    drawFoil(foil.ctx);
    layer = offscreen(win.w, win.h, dpr);
    coat.resize(win.w, win.h, dpr, (c, w, h) => {
      rr(c, 0, 0, w, h, 9 * s);
      c.fillStyle = "#fff";
      c.fill();
    });
    if (done) coat.clearAll();
  }

  function drawTicket(c: CanvasRenderingContext2D) {
    const { W, H, tx, ty, tw, th, s, stubW, mainX, mainW, bandH, pad, fine, win, dpr } = L;

    let g = c.createRadialGradient(W * 0.5, H * 0.15, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.85);
    g.addColorStop(0, tone(pal.backdrop, 1, 2));
    g.addColorStop(0.5, pal.backdrop);
    g.addColorStop(1, kitShade(pal.backdrop, -0.56));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    const notch = 9 * s;
    const r = 12 * s;
    const px = mainX;
    const outline = () => {
      c.beginPath();
      c.moveTo(tx + r, ty);
      c.lineTo(px - notch, ty);
      c.arc(px, ty, notch, Math.PI, 0, true);
      c.lineTo(tx + tw - r, ty);
      c.arcTo(tx + tw, ty, tx + tw, ty + r, r);
      c.lineTo(tx + tw, ty + th - r);
      c.arcTo(tx + tw, ty + th, tx + tw - r, ty + th, r);
      c.lineTo(px + notch, ty + th);
      c.arc(px, ty + th, notch, 0, Math.PI, true);
      c.lineTo(tx + r, ty + th);
      c.arcTo(tx, ty + th, tx, ty + th - r, r);
      c.lineTo(tx, ty + r);
      c.arcTo(tx, ty, tx + r, ty, r);
      c.closePath();
    };

    c.save();
    c.shadowColor = "rgba(0,0,0,0.6)";
    c.shadowBlur = 42 * s * dpr;
    c.shadowOffsetY = 22 * s * dpr;
    outline();
    c.fillStyle = pal.paper;
    c.fill();
    c.restore();

    c.save();
    outline();
    c.clip();
    let lg = c.createLinearGradient(0, ty, 0, ty + th);
    lg.addColorStop(0, tone(pal.paper, 0.49, 1.01));
    lg.addColorStop(1, tone(pal.paper, 1.42, 0.99));
    c.fillStyle = lg;
    c.fillRect(tx, ty, tw, th);

    // guilloche
    c.lineWidth = 0.7;
    c.strokeStyle = kitAlpha(gold(1.16, 0.79), 0.17);
    for (let i = 0; i <= 30; i++) {
      const y0 = ty + (th * i) / 30;
      c.beginPath();
      for (let x = tx; x <= tx + tw + 4; x += 3) {
        const y = y0 + Math.sin((x - tx) * (0.045 / s) + i * 0.6) * 5 * s + Math.sin((x - tx) * (0.012 / s) + i * 1.7) * 7 * s;
        if (x === tx) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }

    c.fillStyle = "rgba(120,70,20,0.05)";
    c.fillRect(tx, ty, stubW, th);

    // header band
    lg = c.createLinearGradient(0, ty, 0, ty + bandH);
    lg.addColorStop(0, pal.banner);
    lg.addColorStop(1, tone(pal.banner, 1.08, 0.63));
    c.fillStyle = lg;
    c.fillRect(mainX, ty, mainW, bandH);
    c.strokeStyle = kitAlpha(gold(0.59, 1.08), 0.06);
    c.lineWidth = 1;
    for (let x = mainX - bandH; x < tx + tw; x += 7 * s) {
      c.beginPath();
      c.moveTo(x, ty + bandH);
      c.lineTo(x + bandH, ty);
      c.stroke();
    }
    c.fillStyle = goldGrad(c, mainX, mainX + mainW);
    c.fillRect(mainX, ty + bandH - 2.2 * s, mainW, 2.2 * s);

    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    c.font = `700 ${Math.round(bandH * 0.42)}px Fraunces, Georgia, serif`;
    spacing(c, 1.2 * s);
    c.fillStyle = goldGrad(c, mainX + pad, mainX + pad + mainW * 0.6);
    c.fillText("GOLDEN HOUR", mainX + pad, ty + bandH * 0.56);
    c.font = `600 ${Math.max(6.5, bandH * 0.13)}px Inter, sans-serif`;
    spacing(c, 1.6 * s);
    c.fillStyle = "rgba(252,228,186,0.78)";
    c.fillText("INSTANT PRIZE  ·  MATCH THREE TO WIN", mainX + pad, ty + bandH * 0.83, mainW - pad * 2 - bandH * 0.7);
    spacing(c, 0);

    // price seal
    const sr = bandH * 0.3;
    const sx = tx + tw - pad - sr;
    const sy = ty + bandH * 0.5;
    g = c.createRadialGradient(sx - sr * 0.3, sy - sr * 0.35, 1, sx, sy, sr);
    g.addColorStop(0, gold(0.29, 1.07));
    g.addColorStop(0.6, pal.foil);
    g.addColorStop(1, gold(1.43, 0.75));
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const rad = i % 2 ? sr : sr * 0.92;
      c.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
    c.strokeStyle = kitAlpha(gold(2.39, 0.52), 0.45);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(sx, sy, sr * 0.74, 0, TAU);
    c.stroke();
    c.fillStyle = "#5a0f26";
    c.font = `700 ${sr * 0.82}px "Space Grotesk", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("$5", sx, sy + sr * 0.04);

    // perforation
    c.strokeStyle = "rgba(110,80,40,0.45)";
    c.lineWidth = 1.2;
    c.setLineDash([2.5 * s, 4 * s]);
    c.beginPath();
    c.moveTo(px, ty + notch + 3);
    c.lineTo(px, ty + th - notch - 3);
    c.stroke();
    c.setLineDash([]);

    // stub
    const scx = tx + stubW / 2;
    c.fillStyle = goldGrad(c, scx - 10 * s, scx + 10 * s);
    star4(c, scx, ty + th * 0.1, 9 * s);
    c.save();
    c.translate(scx, ty + th * 0.43);
    c.rotate(-Math.PI / 2);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#5a1027";
    c.font = `700 ${stubW * 0.17}px "Space Grotesk", sans-serif`;
    spacing(c, 1.5 * s);
    c.fillText("No. 004217", 0, -stubW * 0.09);
    c.fillStyle = "rgba(90,60,30,0.62)";
    c.font = `600 ${stubW * 0.074}px Inter, sans-serif`;
    spacing(c, 2 * s);
    c.fillText("KEEP THIS STUB", 0, stubW * 0.16);
    spacing(c, 0);
    c.restore();
    const br = kitRand(99);
    let by = ty + th * 0.75;
    c.fillStyle = "#2a1a12";
    while (by < ty + th * 0.92) {
      const hgt = (0.6 + br() * 1.8) * s;
      c.fillRect(tx + stubW * 0.2, by, stubW * 0.6, hgt);
      by += hgt + (0.9 + br() * 1.6) * s;
    }

    // prize panel (lives under the foil)
    rr(c, win.x, win.y, win.w, win.h, 9 * s);
    lg = c.createLinearGradient(0, win.y, 0, win.y + win.h);
    lg.addColorStop(0, tone(pal.paper, 0.42, 1.02));
    lg.addColorStop(1, tone(pal.paper, 1.14, 1.04));
    c.fillStyle = lg;
    c.fill();
    c.save();
    c.clip();
    c.strokeStyle = kitAlpha(gold(1.08, 0.99), 0.12);
    c.lineWidth = 2 * s;
    const rcx = win.x + win.w / 2;
    const rcy = win.y + win.h * 0.4;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      c.beginPath();
      c.moveTo(rcx, rcy);
      c.lineTo(rcx + Math.cos(a) * win.w, rcy + Math.sin(a) * win.w);
      c.stroke();
    }
    c.restore();
    rr(c, win.x + 0.5, win.y + 0.5, win.w - 1, win.h - 1, 9 * s);
    c.strokeStyle = kitAlpha(gold(1.36, 0.67), 0.35);
    c.lineWidth = 1;
    c.stroke();

    const bR = Math.min(win.h * 0.22, win.w * 0.1);
    const bY = win.y + win.h * 0.38;
    L.badges = [-1, 0, 1].map((k) => ({ x: win.x + win.w / 2 + k * win.w * 0.26, y: bY, r: bR }));
    for (const b of L.badges) {
      c.save();
      c.shadowColor = kitAlpha(kitShade(tone(pal.badges, 1.44, 0.44), 0.06), 0.35);
      c.shadowBlur = 8 * s * dpr;
      c.shadowOffsetY = 3 * s * dpr;
      g = c.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.35, 1, b.x, b.y, b.r);
      g.addColorStop(0, kitShade(tone(pal.badges, 1.44, 1.43), 0.31));
      g.addColorStop(0.55, pal.badges);
      g.addColorStop(1, tone(pal.badges, 1.14, 0.66));
      c.fillStyle = g;
      c.beginPath();
      c.arc(b.x, b.y, b.r, 0, TAU);
      c.fill();
      c.restore();
      c.lineWidth = 2.6 * s;
      c.strokeStyle = goldGrad(c, b.x - b.r, b.x + b.r);
      c.beginPath();
      c.arc(b.x, b.y, b.r - 1.3 * s, 0, TAU);
      c.stroke();
      c.lineWidth = 0.8;
      c.strokeStyle = "rgba(255,240,210,0.6)";
      c.beginPath();
      c.arc(b.x, b.y, b.r * 0.78, 0, TAU);
      c.stroke();
      c.font = `700 ${b.r * 1.25}px "Space Grotesk", sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = kitAlpha(tone(pal.badges, 1.63, 0.42), 0.5);
      c.fillText("7", b.x + 1.2 * s, b.y + b.r * 0.06 + 1.6 * s);
      c.fillStyle = "#fff4dc";
      c.fillText("7", b.x, b.y + b.r * 0.06);
    }

    const fs = win.h * 0.17;
    const winTextY = win.y + win.h * 0.8;
    c.textBaseline = "middle";
    c.textAlign = "left";
    c.font = `700 ${fs}px Fraunces, Georgia, serif`;
    spacing(c, 1 * s);
    const w1 = c.measureText("YOU WIN ").width;
    c.font = `700 ${fs * 1.04}px "Space Grotesk", sans-serif`;
    spacing(c, 0);
    const w2 = c.measureText(opts.prize).width;
    const x0 = win.x + win.w / 2 - (w1 + w2) / 2;
    c.font = `700 ${fs}px Fraunces, Georgia, serif`;
    spacing(c, 1 * s);
    c.fillStyle = "#6b1530";
    c.fillText("YOU WIN ", x0, winTextY);
    spacing(c, 0);
    c.font = `700 ${fs * 1.04}px "Space Grotesk", sans-serif`;
    c.fillStyle = "#a8721a";
    c.fillText(opts.prize, x0 + w1, winTextY);

    c.font = `500 ${Math.max(6.5, 8.5 * s)}px Inter, sans-serif`;
    c.fillStyle = "rgba(95,64,30,0.6)";
    c.textAlign = "left";
    c.textBaseline = "middle";
    c.fillText("Prize must be claimed within 180 days · kinetixUI sample", mainX + pad, ty + th - fine * 0.5, mainW - pad * 2);
    c.restore();

    outline();
    c.strokeStyle = "rgba(120,80,20,0.3)";
    c.lineWidth = 1;
    c.stroke();
  }

  function drawFoil(c: CanvasRenderingContext2D) {
    const { win, s } = L;
    const w = win.w;
    const h = win.h;
    rr(c, 0, 0, w, h, 9 * s);
    c.save();
    c.clip();
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, gold(1.25, 0.66));
    g.addColorStop(0.18, gold(0.76, 0.95));
    g.addColorStop(0.36, gold(0.36, 1.02));
    g.addColorStop(0.52, gold(1.01, 0.9));
    g.addColorStop(0.7, gold(0.52, 1.01));
    g.addColorStop(0.86, gold(1.16, 0.78));
    g.addColorStop(1, gold(1.36, 0.6));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const r = kitRand(3);
    const streakLight = gold(0.13, 1.03);
    const streakDark = gold(1.82, 0.42);
    for (let i = 0; i < h * 1.8; i++) {
      const y = r() * h;
      c.fillStyle = r() < 0.5 ? kitAlpha(streakLight, 0.04 + r() * 0.08) : kitAlpha(streakDark, 0.03 + r() * 0.07);
      c.fillRect(0, y, w, 0.4 + r() * 0.6);
    }
    // embossed lettering
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(-0.2);
    c.font = `800 ${Math.max(8, 11 * s)}px Inter, sans-serif`;
    spacing(c, 2.2 * s);
    c.textBaseline = "middle";
    c.textAlign = "left";
    const label = "SCRATCH  ✦  ";
    const lw = c.measureText(label).width;
    const rowH = 21 * s;
    const reach = Math.hypot(w, h) / 2 + lw;
    const embossHi = kitAlpha(gold(0.2, 1.05), 0.5);
    const embossLo = kitAlpha(gold(1.91, 0.5), 0.42);
    const embossFace = kitAlpha(gold(0.9, 0.92), 0.88);
    for (let row = -Math.ceil(reach / rowH); row <= Math.ceil(reach / rowH); row++) {
      for (let x = -reach - (row % 2 ? lw / 2 : 0); x < reach; x += lw) {
        const y = row * rowH;
        c.fillStyle = embossHi;
        c.fillText(label, x - 0.6, y - 0.6);
        c.fillStyle = embossLo;
        c.fillText(label, x + 0.6, y + 0.6);
        c.fillStyle = embossFace;
        c.fillText(label, x, y);
      }
    }
    spacing(c, 0);
    c.restore();
    // bevel
    const bevel = c.createLinearGradient(0, 0, w, h);
    const bevelHi = gold(0.17, 1.03);
    bevel.addColorStop(0, kitAlpha(bevelHi, 0.9));
    bevel.addColorStop(0.5, kitAlpha(bevelHi, 0.1));
    bevel.addColorStop(1, kitAlpha(gold(2.7, 0.44), 0.6));
    rr(c, 0.75, 0.75, w - 1.5, h - 1.5, 9 * s);
    c.strokeStyle = bevel;
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  function compose() {
    const c = layer.ctx;
    const w = L.win.w;
    const h = L.win.h;
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, w, h);
    c.drawImage(foil.c, 0, 0, w, h);

    const ang = -0.45;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const half = (Math.abs(dx) * w + Math.abs(dy) * h) / 2;
    const cx = w / 2;
    const cy = h / 2;
    const ext = (p: number) => (p + 1) / 3;
    const mk = () => c.createLinearGradient(cx - 3 * dx * half, cy - 3 * dy * half, cx + 3 * dx * half, cy + 3 * dy * half);
    const k = sheen;

    c.globalCompositeOperation = "multiply";
    let g = mk();
    g.addColorStop(ext(k - 0.55), kitAlpha(sheenDark, 0));
    g.addColorStop(ext(k - 0.32), kitAlpha(sheenDark, 0.38));
    g.addColorStop(ext(k - 0.12), kitAlpha(sheenDark, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    c.globalCompositeOperation = "screen";
    g = mk();
    g.addColorStop(ext(k - 0.22), kitAlpha(glow, 0));
    g.addColorStop(ext(k - 0.07), kitAlpha(glow, 0.35));
    g.addColorStop(ext(k), kitAlpha(peak, 0.82));
    g.addColorStop(ext(k + 0.07), kitAlpha(glow, 0.35));
    g.addColorStop(ext(k + 0.22), kitAlpha(glow, 0));
    g.addColorStop(ext(k + 0.3), kitAlpha(glow, 0));
    g.addColorStop(ext(k + 0.38), kitAlpha(glow, 0.3));
    g.addColorStop(ext(k + 0.46), kitAlpha(glow, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    c.fillStyle = kitAlpha(peak, 0.95);
    for (const gl of L.glints) {
      const along = gl.u * 0.75 + gl.v * 0.25;
      const b = Math.pow(Math.max(0, Math.cos((along - k) * 11)), 28);
      star4(c, gl.u * w, gl.v * h, b * 7 * gl.k * L.s);
    }

    c.globalCompositeOperation = "destination-in";
    c.drawImage(coat.mask.c, 0, 0, w, h);
    c.globalCompositeOperation = "source-over";
  }

  /* particles */
  function spawnFleck(x: number, y: number, vx: number, vy: number) {
    if (flecks.length > 420) flecks.shift();
    flecks.push({
      x,
      y,
      vx,
      vy,
      a: rng() * TAU,
      va: (rng() - 0.5) * 22,
      s: (1.4 + rng() * 2.6) * Math.max(0.8, L.s),
      ph: rng() * TAU,
      life: 0,
      max: 1.1 + rng() * 0.9,
    });
  }

  function burst(x: number, y: number, n: number) {
    // Golds from the foil and pink from the badges; the rest are party colours.
    const colors = [
      gold(0.7, 1.09),
      gold(0.15, 1.02),
      kitShade(tone(pal.badges, 1.25, 1.18), 0.31),
      "#a78bfa",
      "#5ee0c2",
      "#ff9f43",
      gold(0.38, 1.04),
    ];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (rng() - 0.5) * 2.4;
      const sp = 360 + rng() * 540;
      confetti.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        a: rng() * TAU,
        va: (rng() - 0.5) * 12,
        w: 5 + rng() * 5,
        h: 8 + rng() * 7,
        color: colors[(rng() * colors.length) | 0],
        ph: rng() * TAU,
        fs: 6 + rng() * 9,
        life: 0,
        round: rng() < 0.18,
      });
    }
  }

  function drawParticles(dt: number, t: number) {
    const dpr = L.dpr;
    for (let i = flecks.length - 1; i >= 0; i--) {
      const f = flecks[i];
      f.life += dt;
      f.vy += 1400 * dt;
      f.vx *= Math.exp(-2 * dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.a += f.va * dt;
      if (f.y > L.H + 20 || f.life > f.max) {
        flecks.splice(i, 1);
        continue;
      }
      const flip = Math.cos(f.a * 1.3 + f.ph);
      const fy = Math.max(0.18, Math.abs(flip));
      const b = Math.abs(Math.sin(f.a + f.ph));
      const cs = Math.cos(f.a);
      const sn = Math.sin(f.a);
      ctx.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * f.x, dpr * f.y);
      ctx.globalAlpha = Math.min(1, (f.max - f.life) * 3);
      ctx.fillStyle = fleckShades[Math.round(b * 11)];
      const s = f.s;
      ctx.beginPath();
      ctx.moveTo(-s, -0.5 * s * fy);
      ctx.lineTo(0.9 * s, -0.7 * s * fy);
      ctx.lineTo(s, 0.5 * s * fy);
      ctx.lineTo(-0.7 * s, 0.65 * s * fy);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = confetti.length - 1; i >= 0; i--) {
      const p = confetti[i];
      p.life += dt;
      p.vy += 820 * dt;
      p.vx *= Math.exp(-1.6 * dt);
      p.vy *= Math.exp(-1.2 * dt);
      p.x += p.vx * dt + Math.sin(t * 3 + p.ph) * 24 * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
      if (p.y > L.H + 30 || p.life > 4.5) {
        confetti.splice(i, 1);
        continue;
      }
      const sy = Math.cos(t * p.fs + p.ph);
      const cs = Math.cos(p.a);
      const sn = Math.sin(p.a);
      ctx.setTransform(dpr * cs, dpr * sn, -dpr * sn, dpr * cs, dpr * p.x, dpr * p.y);
      ctx.globalAlpha = Math.min(1, (4.5 - p.life) * 1.5);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.w * 0.5, p.w * 0.5 * Math.max(0.15, Math.abs(sy)), 0, 0, TAU);
        ctx.fill();
      } else {
        const hh = p.h * Math.max(0.12, Math.abs(sy));
        ctx.fillRect(-p.w / 2, -hh / 2, p.w, hh);
        if (sy < 0) {
          ctx.fillStyle = "rgba(0,0,0,0.22)";
          ctx.fillRect(-p.w / 2, -hh / 2, p.w, hh);
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawWin(t: number) {
    const { win, s } = L;
    const age = t - doneT;
    ctx.save();
    rr(ctx, win.x, win.y, win.w, win.h, 9 * s);
    ctx.clip();
    const ph = (age % 2.8) / 1.3;
    if (ph < 1) {
      const x = win.x - win.w * 0.35 + ph * win.w * 1.7;
      const g = ctx.createLinearGradient(x - 46 * s, win.y, x + 46 * s, win.y + win.h * 0.55);
      g.addColorStop(0, kitAlpha(glow, 0));
      g.addColorStop(0.5, kitAlpha(gold(0.17, 1.03), 0.55));
      g.addColorStop(1, kitAlpha(glow, 0));
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.fillRect(win.x, win.y, win.w, win.h);
    }
    ctx.restore();
    ctx.fillStyle = kitAlpha(gold(0.12, 1.03), 0.95);
    L.badges.forEach((b, i) => {
      const k = Math.max(0, Math.sin(age * 2.6 + i * 2.1));
      star4(ctx, b.x + b.r * 0.62, b.y - b.r * 0.62, b.r * 0.38 * k * k);
    });
  }

  function complete() {
    const { win } = L;
    done = true;
    doneT = clock;
    compose();
    const snap = offscreen(win.w, win.h, L.dpr);
    snap.ctx.drawImage(layer.c, 0, 0, win.w, win.h);
    fall = { c: snap.c, t: 0 };
    const { GW, GH, grid } = coat;
    let n = 0;
    for (let i = 0; i < grid.length && n < 240; i++) {
      if (!grid[i] && rng() < 0.3) {
        n++;
        spawnFleck(
          win.x + (((i % GW) + 0.5) / GW) * win.w,
          win.y + ((((i / GW) | 0) + 0.5) / GH) * win.h,
          (rng() - 0.5) * 260,
          -rng() * 260
        );
      }
    }
    coat.clearAll();
    burst(win.x + win.w / 2, win.y + win.h * 0.45, 160);
    stage.style.cursor = "default";
    opts.onReveal();
  }

  function scratchTo(x0: number, y0: number, x1: number, y1: number, dt: number) {
    const { win, s } = L;
    const r = 15 * Math.max(0.78, s);
    const fresh = coat.scratch(x0 - win.x, y0 - win.y, x1 - win.x, y1 - win.y, r, rng);
    if (fresh > 0) {
      const vx = dt ? (x1 - x0) / dt : 0;
      const vy = dt ? (y1 - y0) / dt : 0;
      const n = Math.min(9, Math.ceil(fresh * 0.35));
      for (let i = 0; i < n; i++) {
        spawnFleck(
          x1 + (rng() - 0.5) * r * 1.4,
          y1 + (rng() - 0.5) * r * 1.4,
          (rng() - 0.5) * 220 + vx * 0.12,
          -60 - rng() * 170 + vy * 0.08
        );
      }
    }
    if (!done && coat.progress() > 0.6) complete();
  }

  const toLocal = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    if (done || e.button > 0) return;
    scratching = true;
    pid = e.pointerId;
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // capture isn't available for this pointer
    }
    const [x, y] = toLocal(e);
    ptr.x = x;
    ptr.y = y;
    ptr.inside = true;
    last = [x, y];
    lastT = performance.now();
    scratchTo(x, y, x, y, 0);
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    const [x, y] = toLocal(e);
    ptr.x = x;
    ptr.y = y;
    ptr.inside = true;
    if (!scratching || e.pointerId !== pid || done) return;
    let evs = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
    if (!evs.length) evs = [e];
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastT) / 1000);
    lastT = now;
    for (const ev of evs) {
      const [cx, cy] = toLocal(ev);
      scratchTo(last[0], last[1], cx, cy, dt / evs.length);
      last = [cx, cy];
      if (done) break;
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

  view.onResize(layout);
  whenFontsReady(kit, "gold-foil-ticket-fonts", FONT_CSS, FONT_SPECS, layout);

  return {
    frame(t, dt) {
      clock = t;
      const { W, H, win } = L;
      const target = ptr.inside
        ? kitClamp(((ptr.x - win.x) / win.w) * 0.75 + ((ptr.y - win.y) / win.h) * 0.25, -0.3, 1.3)
        : 0.5 + 0.62 * Math.sin(t * 0.55);
      sheen = kitSmooth(sheen, target, ptr.inside ? 9 : 3, dt);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base.c, 0, 0, W, H);
      if (done) drawWin(t);
      else {
        compose();
        ctx.save();
        ctx.shadowColor = kitAlpha(gold(2.73, 0.38), 0.55);
        ctx.shadowBlur = 3 * L.dpr;
        ctx.shadowOffsetY = 1.3 * L.dpr;
        ctx.drawImage(layer.c, win.x, win.y, win.w, win.h);
        ctx.restore();
      }
      if (fall) {
        fall.t += dt;
        const p = fall.t;
        const a = Math.max(0, 1 - p / 0.95);
        if (a <= 0) fall = null;
        else {
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate(win.x + win.w / 2 + p * 50 * L.s, win.y + win.h / 2 + 820 * p * p);
          ctx.rotate(0.3 * p + 0.5 * p * p);
          const sc = 1 - 0.08 * p;
          ctx.scale(sc, sc);
          ctx.drawImage(fall.c, -win.w / 2, -win.h / 2, win.w, win.h);
          ctx.restore();
        }
      }
      drawParticles(dt, t);
    },
  };
}

export default GoldFoilTicket;
