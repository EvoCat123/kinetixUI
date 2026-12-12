"use client";

/**
 * LuggageScan — A suitcase rolling along an airport belt; the lens shows what's packed inside in scanner colours.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#x-ray-lens
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const luggageScanColors = {
  /** The hall's wall; the belt and the scanner's front are its shades. */
  wall: "#272c3b",
  /** The suitcase's leather, straps and corners. */
  suitcase: "#7a4522",
  /** The X-ray picture's backdrop in the lens; its scan lines take this hue. */
  screen: "#0c1d46",
  /** The lens's glass glow, crosshair and sweeping scan line. */
  lens: "#78d2ff",
};
export type LuggageScanColors = typeof luggageScanColors;

export interface LuggageScanProps {
  /** Change any of its colours; the rest keep their defaults (see luggageScanColors). */
  colors?: Partial<LuggageScanColors>;
  className?: string;
  style?: CSSProperties;
}

export function LuggageScan({ colors, className, style }: LuggageScanProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...luggageScanColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as LuggageScanColors;
    return kitMount(el, (kit) => luggageScan(kit, { colors: c }));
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

/** The scanner's readouts are in Share Tech Mono, which isn't a system font: it loads from Google Fonts with the rest. */
const FONT_CSS =
  "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@600&family=JetBrains+Mono:wght@600&family=Share+Tech+Mono&family=Space+Grotesk:wght@700&display=swap');";
const FONT_SPECS = ['500 11px "Share Tech Mono"', '600 10px "Inter"', '700 12px "Space Grotesk"', '600 10px "JetBrains Mono"'];

interface Off {
  c: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
}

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
  if (!ctx) throw new Error("LuggageScan: no 2D canvas");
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

/** A colour scaled brighter (k > 1) or darker (k < 1): unlike mixing in white, it keeps its hue and strength. */
function tone(hex: string, k: number) {
  const [r, g, b] = kitRgb(hex);
  return kitHex(r * k, g * k, b * k);
}

/** The X-ray's light for a screen colour, as "r,g,b": the screen's own hue at full strength, softened toward white. */
function rayOf(screen: string) {
  const [r, g, b] = kitRgb(screen);
  return kitRgb(kitShade(tone(screen, 255 / Math.max(1, r, g, b)), 0.45)).join(",");
}

const ORG = "255,150,45";
const MIX = "70,225,140";
const MET = "80,140,255";

type Kind = "ORGANIC" | "MIXED" | "METAL";
const KIND_RGB: Record<Kind, string> = { ORGANIC: ORG, MIXED: MIX, METAL: MET };

interface Item {
  name: string;
  kind: Kind;
  /** u0, v0, u1, v1 in the suitcase body. */
  box: [number, number, number, number];
  /** Shown with a warning. */
  flag?: boolean;
}

const ITEMS: Item[] = [
  { name: "LAPTOP", kind: "METAL", box: [0.07, 0.11, 0.47, 0.51] },
  { name: "PHONE", kind: "MIXED", box: [0.495, 0.11, 0.575, 0.35] },
  { name: "BOOK", kind: "ORGANIC", box: [0.6, 0.09, 0.92, 0.39] },
  { name: "HEADPHONES", kind: "METAL", box: [0.6, 0.37, 0.9, 0.65] },
  { name: "WATER BOTTLE", kind: "MIXED", box: [0.07, 0.6, 0.38, 0.74], flag: true },
  { name: "SCISSORS", kind: "METAL", box: [0.33, 0.49, 0.53, 0.62], flag: true },
  { name: "KEYS", kind: "METAL", box: [0.05, 0.79, 0.18, 0.96] },
  { name: "COINS", kind: "METAL", box: [0.18, 0.8, 0.3, 0.95] },
  { name: "RUBBER DUCK", kind: "ORGANIC", box: [0.3, 0.74, 0.46, 0.94] },
  { name: "APPLE", kind: "ORGANIC", box: [0.45, 0.79, 0.56, 0.94] },
  { name: "SNEAKERS", kind: "ORGANIC", box: [0.58, 0.62, 0.95, 0.95] },
];

interface Layout {
  W: number;
  H: number;
  dpr: number;
  beltY: number;
  beltH: number;
  /** Suitcase body height and width. */
  sh: number;
  sw: number;
  handleH: number;
  wheelR: number;
  /** The suitcase sprite, handle and wheels included. */
  spW: number;
  spH: number;
  caseTop: number;
  /** Lens radius. */
  r: number;
  k: number;
}

function luggageScan(kit: Kit, opts: { colors: LuggageScanColors }): KitApi {
  const C = opts.colors;
  const RAY = rayOf(C.screen);
  const stage = kit.stage;
  const view = kit.canvas2d();
  const ctx = view.ctx;
  const p = kit.pointer(stage);
  // Set by layout(), which onResize runs right away.
  let L: Layout;
  let bgN: Off;
  let bgX: Off;
  let caseN: Off;
  let caseX: Off;
  let travelled = 0;
  let bagX: number | null = null;
  let v = 0;
  let held = 0;
  let phase: "in" | "hold" | "out" = "hold";
  const lens = { x: 0, y: 0, init: false };
  let readout: Pick<Item, "name" | "kind" | "flag"> | null = null;
  let readA = 0;
  stage.style.cursor = "none";

  function layout() {
    const W = view.w;
    const H = view.h;
    const dpr = view.dpr;
    const beltY = Math.round(H * 0.72);
    const beltH = Math.max(24, Math.round(H * 0.07));
    const sh = kitClamp(Math.min(H * 0.4, W * 0.34), 96, 196);
    const sw = sh * 1.5;
    const handleH = sh * 0.13;
    const wheelR = sh * 0.055;
    const spW = sw;
    const spH = handleH + sh + wheelR * 2;
    const caseTop = beltY + beltH * 0.18 - spH;
    const r = kitClamp(Math.min(W, H) * 0.2, 62, 98);
    L = { W, H, dpr, beltY, beltH, sh, sw, handleH, wheelR, spW, spH, caseTop, r, k: sh / 196 };
    if (bagX !== null && phase === "hold") bagX = W / 2 - sw / 2;
    bgN = offscreen(W, H, dpr);
    bakeBgN(bgN.ctx);
    bgX = offscreen(W, H, dpr);
    bakeBgX(bgX.ctx);
    caseN = offscreen(spW, spH, dpr);
    bakeCaseN(caseN.ctx);
    caseX = offscreen(spW, spH, dpr);
    bakeCaseX(caseX.ctx);
  }

  function bakeBgN(c: CanvasRenderingContext2D) {
    const { W, H, beltY, beltH, dpr } = L;
    let g: CanvasGradient = c.createLinearGradient(0, 0, 0, beltY);
    g.addColorStop(0, C.wall);
    g.addColorStop(1, kitShade(C.wall, -0.42));
    c.fillStyle = g;
    c.fillRect(0, 0, W, beltY);
    g = c.createRadialGradient(W * 0.5, beltY * 0.55, 10, W * 0.5, beltY * 0.55, W * 0.7);
    const glow = tone(C.wall, 3.2);
    g.addColorStop(0, kitAlpha(glow, 0.1));
    g.addColorStop(1, kitAlpha(glow, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, W, beltY);
    c.fillStyle = "rgba(255,255,255,0.03)";
    for (let x = 60; x < W; x += 120) c.fillRect(x, 0, 1, beltY);

    // lane sign
    c.font = "600 10.5px Inter, sans-serif";
    spacing(c, 2);
    const label = "SECURITY · LANE 4";
    const tw = c.measureText(label).width;
    rr(c, 16, 16, tw + 40, 30, 8);
    c.fillStyle = kitShade(C.wall, -0.66);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.07)";
    c.lineWidth = 1;
    c.stroke();
    c.save();
    c.shadowColor = "rgba(255,190,80,0.9)";
    c.shadowBlur = 8 * dpr;
    c.fillStyle = "#ffc25a";
    c.beginPath();
    c.arc(31, 31, 3.2, 0, TAU);
    c.fill();
    c.restore();
    c.fillStyle = "rgba(255,222,160,0.9)";
    c.textBaseline = "middle";
    c.fillText(label, 42, 31.5);
    spacing(c, 0);

    // belt: top surface then front face
    const top = beltH * 0.42;
    g = c.createLinearGradient(0, beltY, 0, beltY + top);
    g.addColorStop(0, kitShade(C.wall, 0.065));
    g.addColorStop(1, kitShade(C.wall, -0.14));
    c.fillStyle = g;
    c.fillRect(0, beltY, W, top);
    g = c.createLinearGradient(0, beltY + top, 0, beltY + beltH);
    g.addColorStop(0, kitShade(C.wall, -0.47));
    g.addColorStop(1, kitShade(C.wall, -0.69));
    c.fillStyle = g;
    c.fillRect(0, beltY + top, W, beltH - top);
    c.fillStyle = "rgba(255,255,255,0.16)";
    c.fillRect(0, beltY, W, 1);

    // machine front
    g = c.createLinearGradient(0, beltY + beltH, 0, H);
    g.addColorStop(0, kitShade(C.wall, 0.09));
    g.addColorStop(0.12, C.wall);
    g.addColorStop(1, kitShade(C.wall, -0.42));
    c.fillStyle = g;
    c.fillRect(0, beltY + beltH, W, H - beltY - beltH);
    c.fillStyle = "rgba(255,255,255,0.2)";
    c.fillRect(0, beltY + beltH, W, 1);
    c.fillStyle = "rgba(0,0,0,0.25)";
    for (let x = 0; x < W; x += 6) c.fillRect(x, H - 14, 3, 6);

    // legend
    const ly = beltY + beltH + (H - beltY - beltH - 14) / 2 + 1;
    let lx = 18;
    c.font = "600 10px Inter, sans-serif";
    spacing(c, 1.6);
    const legend: [string, string][] = [
      ["ORGANIC", ORG],
      ["MIXED", MIX],
      ["METAL", MET],
    ];
    for (const [name, rgb] of legend) {
      c.save();
      c.shadowColor = `rgba(${rgb},0.9)`;
      c.shadowBlur = 6 * dpr;
      c.fillStyle = `rgb(${rgb})`;
      c.beginPath();
      c.arc(lx + 4, ly, 4, 0, TAU);
      c.fill();
      c.restore();
      c.fillStyle = "rgba(220,226,238,0.72)";
      c.fillText(name, lx + 14, ly + 0.5);
      lx += 14 + c.measureText(name).width + 22;
    }
    spacing(c, 0);
  }

  function bakeBgX(c: CanvasRenderingContext2D) {
    const { W, H, beltY, beltH } = L;
    const g = c.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.75);
    g.addColorStop(0, C.screen);
    g.addColorStop(1, kitShade(C.screen, -0.55));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const r = kitRand(11);
    for (let i = 0; i < (W * H) / 90; i++) {
      c.fillStyle = `rgba(${RAY},${0.03 + r() * 0.07})`;
      c.fillRect(r() * W, r() * H, 1, 1);
    }
    c.strokeStyle = `rgba(${RAY},0.08)`;
    c.lineWidth = 1;
    for (let x = 0; x < W; x += 40) {
      c.beginPath();
      c.moveTo(x + 0.5, 0);
      c.lineTo(x + 0.5, beltY);
      c.stroke();
    }
    // belt + rollers
    c.fillStyle = `rgba(${RAY},0.07)`;
    c.fillRect(0, beltY, W, beltH);
    c.strokeStyle = `rgba(${RAY},0.4)`;
    c.beginPath();
    c.moveTo(0, beltY + 0.5);
    c.lineTo(W, beltY + 0.5);
    c.moveTo(0, beltY + beltH - 0.5);
    c.lineTo(W, beltY + beltH - 0.5);
    c.stroke();
    for (let x = 20; x < W + 40; x += 46) {
      c.beginPath();
      c.ellipse(x, beltY + beltH * 0.55, beltH * 0.36, beltH * 0.3, 0, 0, TAU);
      c.fillStyle = `rgba(${MET},0.16)`;
      c.fill();
      c.strokeStyle = `rgba(${MET},0.55)`;
      c.stroke();
      c.fillStyle = `rgba(${MET},0.9)`;
      c.beginPath();
      c.arc(x, beltY + beltH * 0.55, 2, 0, TAU);
      c.fill();
    }
    c.fillStyle = `rgba(${MET},0.22)`;
    c.fillRect(0, beltY + beltH + 6, W, 5);
    c.fillStyle = `rgba(${MET},0.12)`;
    for (let x = 30; x < W; x += 140) c.fillRect(x, beltY + beltH + 11, 6, H - beltY - beltH);
  }

  function bakeCaseN(c: CanvasRenderingContext2D) {
    const { sw, sh, handleH, wheelR } = L;
    const bt = handleH;
    const rad = sh * 0.09;

    // handle
    rr(c, sw * 0.38, 0, sw * 0.24, handleH + rad, handleH * 0.5);
    c.fillStyle = kitShade(C.suitcase, -0.76);
    c.fill();
    c.save();
    c.globalCompositeOperation = "destination-out";
    rr(c, sw * 0.415, handleH * 0.36, sw * 0.17, handleH + rad, handleH * 0.25);
    c.fill();
    c.restore();
    c.strokeStyle = "rgba(255,255,255,0.12)";
    c.lineWidth = 1;
    rr(c, sw * 0.38 + 0.5, 0.5, sw * 0.24 - 1, handleH, handleH * 0.5);
    c.stroke();

    // wheels
    for (const x of [sw * 0.12, sw * 0.88]) {
      c.fillStyle = "#0d0d10";
      c.beginPath();
      c.arc(x, bt + sh + wheelR * 0.85, wheelR, 0, TAU);
      c.fill();
      c.fillStyle = "#6b6f78";
      c.beginPath();
      c.arc(x, bt + sh + wheelR * 0.85, wheelR * 0.35, 0, TAU);
      c.fill();
    }

    // body
    rr(c, 0, bt, sw, sh, rad);
    let g = c.createLinearGradient(0, bt, 0, bt + sh);
    g.addColorStop(0, kitShade(tone(C.suitcase, 1.22), 0.04));
    g.addColorStop(0.5, C.suitcase);
    g.addColorStop(1, kitShade(C.suitcase, -0.25));
    c.fillStyle = g;
    c.fill();
    c.save();
    rr(c, 0, bt, sw, sh, rad);
    c.clip();
    const r = kitRand(5);
    // The leather's light sheen, in its own hue.
    const sheen = kitRgb(kitShade(tone(C.suitcase, 2), 0.65)).join(",");
    for (let i = 0; i < (sw * sh) / 14; i++) {
      c.fillStyle = r() < 0.5 ? `rgba(0,0,0,${0.04 + r() * 0.05})` : `rgba(${sheen},${0.025 + r() * 0.03})`;
      c.fillRect(r() * sw, bt + r() * sh, 1.2, 1.2);
    }
    g = c.createLinearGradient(0, bt, 0, bt + sh);
    g.addColorStop(0, `rgba(${sheen},0.2)`);
    g.addColorStop(0.25, `rgba(${sheen},0)`);
    g.addColorStop(0.8, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.3)");
    c.fillStyle = g;
    c.fillRect(0, bt, sw, sh);

    // straps
    for (const u of [0.26, 0.74]) {
      const x = sw * u;
      const w = sw * 0.075;
      g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, kitShade(C.suitcase, -0.52));
      g.addColorStop(0.5, kitShade(C.suitcase, -0.39));
      g.addColorStop(1, kitShade(C.suitcase, -0.58));
      c.fillStyle = g;
      c.fillRect(x - w / 2, bt, w, sh);
      c.setLineDash([3, 3]);
      c.strokeStyle = "rgba(240,200,150,0.4)";
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(x - w / 2 + 3, bt);
      c.lineTo(x - w / 2 + 3, bt + sh);
      c.moveTo(x + w / 2 - 3, bt);
      c.lineTo(x + w / 2 - 3, bt + sh);
      c.stroke();
      c.setLineDash([]);
      const by = bt + sh * 0.36;
      g = c.createLinearGradient(x - w, by, x + w, by + w);
      g.addColorStop(0, "#fff0b0");
      g.addColorStop(0.5, "#c99a3a");
      g.addColorStop(1, "#8a6420");
      c.strokeStyle = g;
      c.lineWidth = 2.4;
      rr(c, x - w * 0.72, by, w * 1.44, w * 1.1, 3);
      c.stroke();
      c.beginPath();
      c.moveTo(x, by + 2);
      c.lineTo(x, by + w * 0.9);
      c.stroke();
    }
    c.restore();

    // piping and stitching
    rr(c, 1.5, bt + 1.5, sw - 3, sh - 3, rad);
    c.strokeStyle = kitAlpha(kitShade(C.suitcase, -0.67), 0.75);
    c.lineWidth = 3;
    c.stroke();
    c.setLineDash([5, 4]);
    rr(c, 8, bt + 8, sw - 16, sh - 16, rad * 0.75);
    c.strokeStyle = "rgba(245,215,170,0.5)";
    c.lineWidth = 1.1;
    c.stroke();
    c.setLineDash([]);

    // corner caps
    const cap = sh * 0.11;
    c.fillStyle = kitShade(C.suitcase, -0.66);
    const corners: [number, number, number][] = [
      [0, bt, 0],
      [sw, bt, Math.PI / 2],
      [sw, bt + sh, Math.PI],
      [0, bt + sh, -Math.PI / 2],
    ];
    for (const [x, y, a] of corners) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      c.moveTo(0, cap);
      c.lineTo(0, rad);
      c.arcTo(0, 0, rad, 0, rad);
      c.lineTo(cap, 0);
      c.quadraticCurveTo(cap * 0.55, cap * 0.55, 0, cap);
      c.fill();
      c.restore();
    }

    // name plate
    g = c.createLinearGradient(sw * 0.45, 0, sw * 0.55, 0);
    g.addColorStop(0, "#d9b25a");
    g.addColorStop(0.5, "#fff0b8");
    g.addColorStop(1, "#b38930");
    rr(c, sw * 0.44, bt + sh * 0.08, sw * 0.12, sh * 0.075, 2);
    c.fillStyle = g;
    c.fill();
    c.fillStyle = "#5a3d12";
    c.font = `700 ${sh * 0.045}px "Space Grotesk", sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("KX", sw * 0.5, bt + sh * 0.118);
  }

  function bakeCaseX(c: CanvasRenderingContext2D) {
    const { sw, sh, handleH, wheelR } = L;
    const bt = handleH;
    const k = L.k;
    const U = (u: number) => u * sw;
    const V = (v: number) => bt + v * sh;
    const shape = (rgb: string, fa: number, sa: number, lw = 1.4) => {
      if (fa) {
        c.fillStyle = `rgba(${rgb},${fa})`;
        c.fill();
      }
      if (sa) {
        c.strokeStyle = `rgba(${rgb},${sa})`;
        c.lineWidth = lw * Math.max(0.8, k);
        c.stroke();
      }
    };
    const at = (u: number, v: number, rot: number, fn: () => void) => {
      c.save();
      c.translate(U(u), V(v));
      c.rotate(rot);
      fn();
      c.restore();
    };
    c.globalCompositeOperation = "lighter";
    c.lineJoin = "round";
    c.lineCap = "round";

    // shell
    rr(c, 0, bt, sw, sh, sh * 0.09);
    shape(RAY, 0.05, 0.5, 2);
    rr(c, 6, bt + 6, sw - 12, sh - 12, sh * 0.07);
    shape(RAY, 0, 0.16, 1);
    c.setLineDash([1.5, 3]);
    rr(c, 3, bt + 3, sw - 6, sh - 6, sh * 0.085);
    shape(MET, 0, 0.6, 1.3);
    c.setLineDash([]);
    rr(c, sw * 0.38, 0, sw * 0.24, handleH + 6, handleH * 0.5);
    shape(MIX, 0.14, 0.5);
    for (const u of [0.3, 0.7]) {
      c.beginPath();
      c.rect(U(u) - sw * 0.011, V(0.02), sw * 0.022, sh * 0.96);
      shape(MET, 0.16, 0.45, 1);
    }
    for (const x of [sw * 0.12, sw * 0.88]) {
      c.beginPath();
      c.arc(x, bt + sh + wheelR * 0.85, wheelR, 0, TAU);
      shape(MIX, 0.25, 0.6);
      c.beginPath();
      c.arc(x, bt + sh + wheelR * 0.85, wheelR * 0.38, 0, TAU);
      shape(MET, 0.7, 0.95);
    }
    for (const u of [0.26, 0.74]) {
      const w = sw * 0.075;
      rr(c, U(u) - w * 0.72, V(0.36), w * 1.44, w * 1.1, 3);
      shape(MET, 0, 0.9, 2);
    }

    // folded clothes underneath everything
    rr(c, U(0.04), V(0.05), sw * 0.92, sh * 0.9, 10);
    shape(ORG, 0.06, 0);
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const v = 0.15 + i * 0.18;
      c.moveTo(U(0.05), V(v));
      c.bezierCurveTo(U(0.3), V(v - 0.05), U(0.6), V(v + 0.06), U(0.95), V(v - 0.02));
    }
    shape(ORG, 0, 0.1, 1);

    // laptop
    at(0.27, 0.31, -0.04, () => {
      const w = sw * 0.4;
      const h = sh * 0.4;
      rr(c, -w / 2, -h / 2, w, h, h * 0.06);
      shape(MIX, 0.14, 0.78, 1.5);
      c.beginPath();
      for (let i = 1; i < 12; i++) {
        c.moveTo(-w * 0.44 + (w * 0.88 * i) / 12, -h * 0.4);
        c.lineTo(-w * 0.44 + (w * 0.88 * i) / 12, -h * 0.02);
      }
      for (let j = 0; j <= 4; j++) {
        c.moveTo(-w * 0.44, -h * 0.4 + (h * 0.38 * j) / 4);
        c.lineTo(w * 0.44, -h * 0.4 + (h * 0.38 * j) / 4);
      }
      shape(MIX, 0, 0.16, 0.8);
      rr(c, -w * 0.14, h * 0.04, w * 0.28, h * 0.2, 3);
      shape(MIX, 0, 0.32, 1);
      rr(c, w * 0.08, -h * 0.44, w * 0.36, h * 0.3, 3);
      shape(MET, 0.14, 0.5, 1);
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.rect(w * 0.12 + (i % 2) * w * 0.15, -h * 0.4 + ((i / 2) | 0) * h * 0.13, w * 0.1, h * 0.09);
        shape(MET, 0.45, 0.8, 0.8);
      }
      for (let i = 0; i < 3; i++) {
        rr(c, -w * 0.44 + i * w * 0.3, h * 0.27, w * 0.27, h * 0.18, 3);
        shape(MET, 0.5, 0.95, 1.2);
      }
      c.beginPath();
      c.rect(-w * 0.48, -h * 0.5, w * 0.96, h * 0.04);
      shape(MET, 0.4, 0.7, 1);
      const screws: [number, number][] = [
        [-0.46, -0.44],
        [0.46, -0.44],
        [-0.46, 0.46],
        [0.46, 0.46],
      ];
      for (const [x, y] of screws) {
        c.beginPath();
        c.arc(x * w, y * h, 1.6, 0, TAU);
        shape(MET, 1, 0);
      }
    });

    // phone in case
    at(0.535, 0.23, 0.05, () => {
      const w = sw * 0.075;
      const h = sh * 0.24;
      rr(c, -w / 2, -h / 2, w, h, w * 0.22);
      shape(MIX, 0.28, 0.85, 1.4);
      rr(c, -w * 0.38, -h * 0.44, w * 0.76, h * 0.88, w * 0.15);
      shape(MET, 0.22, 0.6, 1);
      rr(c, -w * 0.3, -h * 0.08, w * 0.6, h * 0.42, 2);
      shape(MET, 0.5, 0.85, 1);
      c.beginPath();
      c.arc(-w * 0.14, -h * 0.34, w * 0.1, 0, TAU);
      shape(MET, 0.7, 1);
    });

    // book
    at(0.76, 0.24, 0.05, () => {
      const w = sw * 0.32;
      const h = sh * 0.3;
      rr(c, -w / 2, -h / 2, w, h, 3);
      shape(ORG, 0.3, 0.82, 1.5);
      c.beginPath();
      c.rect(-w / 2, -h / 2, w * 0.08, h);
      shape(ORG, 0.3, 0);
      for (let i = 1; i <= 4; i++) {
        c.beginPath();
        c.moveTo(-w / 2 + w * 0.08, h / 2 - i * 2.2);
        c.lineTo(w / 2 - i * 2.2, h / 2 - i * 2.2);
        c.lineTo(w / 2 - i * 2.2, -h / 2 + i * 1.6);
        shape(ORG, 0, 0.16, 0.9);
      }
      c.beginPath();
      c.moveTo(w * 0.15, -h / 2);
      c.lineTo(w * 0.18, h * 0.58);
      shape(ORG, 0, 0.45, 1.6);
    });

    // headphones
    at(0.75, 0.585, 0, () => {
      const R = sh * 0.2;
      c.beginPath();
      c.arc(0, 0, R, Math.PI * 1.04, Math.PI * 1.96);
      shape(MET, 0, 0.85, 3.6);
      c.beginPath();
      c.arc(0, 0, R * 0.9, Math.PI * 1.06, Math.PI * 1.94);
      shape(MET, 0, 0.35, 1);
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.ellipse(sx * R, 0, sw * 0.03, sh * 0.075, 0, 0, TAU);
        shape(MIX, 0.32, 0.85, 1.4);
        c.beginPath();
        c.arc(sx * R, 0, sw * 0.018, 0, TAU);
        shape(MET, 0.55, 0.95, 1);
      }
      c.beginPath();
      c.moveTo(-R, sh * 0.075);
      c.bezierCurveTo(-R * 0.6, sh * 0.2, -R * 1.4, sh * 0.25, -R * 0.9, sh * 0.32);
      shape(MIX, 0, 0.5, 1.2);
    });

    // water bottle (lying down)
    at(0.225, 0.67, -0.03, () => {
      const l = sw * 0.29;
      const d = sh * 0.12;
      rr(c, -l / 2, -d / 2, l * 0.76, d, d * 0.35);
      shape(MIX, 0.1, 0.82, 1.4);
      c.beginPath();
      c.rect(-l / 2 + l * 0.76, -d * 0.24, l * 0.12, d * 0.48);
      shape(MIX, 0.15, 0.8, 1.2);
      rr(c, -l / 2 + l * 0.86, -d * 0.3, l * 0.12, d * 0.6, 2);
      shape(MIX, 0.5, 0.9, 1.2);
      rr(c, -l / 2 + 2, -d / 2 + d * 0.3, l * 0.74, d * 0.68, d * 0.3);
      shape(MIX, 0.34, 0);
      c.beginPath();
      c.moveTo(-l / 2 + 3, -d / 2 + d * 0.3);
      c.bezierCurveTo(-l * 0.2, -d * 0.24, 0, -d * 0.16, l * 0.25, -d * 0.2);
      shape(MIX, 0, 0.75, 1);
    });

    // scissors
    at(0.43, 0.555, 0.35, () => {
      const l = sw * 0.17;
      for (const s of [-1, 1]) {
        c.save();
        c.rotate(s * 0.08);
        c.beginPath();
        c.moveTo(0, -1.5);
        c.lineTo(l * 0.55, s * 1.5);
        c.lineTo(0, 2.5 * s);
        c.closePath();
        shape(MET, 0.85, 1, 1);
        c.beginPath();
        c.ellipse(-l * 0.25, s * l * 0.09, l * 0.13, l * 0.08, s * 0.3, 0, TAU);
        shape(MIX, 0.2, 0.85, 1.6);
        c.restore();
      }
      c.beginPath();
      c.arc(0, 0, 2.2, 0, TAU);
      shape(MET, 1, 1);
    });

    // keys + coins
    at(0.11, 0.86, 0, () => {
      const r0 = sh * 0.035;
      c.beginPath();
      c.arc(0, 0, r0, 0, TAU);
      shape(MET, 0, 0.95, 2);
      [-0.5, 0.25, 1.0].forEach((a, i) => {
        c.save();
        c.rotate(a);
        c.translate(r0 + sh * 0.02, 0);
        c.beginPath();
        c.arc(0, 0, sh * 0.024, 0, TAU);
        shape(MET, 0.75, 0.95, 1);
        c.beginPath();
        const kl = sh * (0.1 + i * 0.012);
        c.moveTo(sh * 0.02, -sh * 0.009);
        c.lineTo(kl, -sh * 0.009);
        for (let t = 0; t < 4; t++) {
          c.lineTo(kl - t * sh * 0.016 - sh * 0.008, sh * 0.009 + (t % 2) * sh * 0.006);
          c.lineTo(kl - t * sh * 0.016 - sh * 0.016, sh * 0.009);
        }
        c.lineTo(sh * 0.02, sh * 0.009);
        c.closePath();
        shape(MET, 0.75, 0.95, 1);
        c.restore();
      });
    });
    const coins: [number, number][] = [
      [0.235, 0.9],
      [0.265, 0.855],
      [0.21, 0.84],
    ];
    for (const [u, v] of coins) {
      c.beginPath();
      c.arc(U(u), V(v), sh * 0.03, 0, TAU);
      shape(MET, 0.55, 0.95, 1.2);
    }

    // rubber duck
    at(0.38, 0.84, 0, () => {
      const s = sh;
      c.beginPath();
      c.ellipse(0, 0, s * 0.075, s * 0.052, 0, 0, TAU);
      shape(ORG, 0.42, 0.9, 1.4);
      c.beginPath();
      c.arc(s * 0.045, -s * 0.06, s * 0.038, 0, TAU);
      shape(ORG, 0.42, 0.9, 1.4);
      c.beginPath();
      c.moveTo(s * 0.078, -s * 0.066);
      c.lineTo(s * 0.11, -s * 0.055);
      c.lineTo(s * 0.078, -s * 0.045);
      c.closePath();
      shape(ORG, 0.6, 0.9, 1);
      c.beginPath();
      c.arc(s * 0.052, -s * 0.07, s * 0.007, 0, TAU);
      shape(ORG, 0, 0.9, 1);
      c.beginPath();
      c.moveTo(-s * 0.04, -s * 0.005);
      c.quadraticCurveTo(-s * 0.01, s * 0.025, s * 0.03, -s * 0.005);
      shape(ORG, 0, 0.5, 1);
    });

    // apple
    at(0.505, 0.865, 0, () => {
      const r0 = sh * 0.05;
      c.beginPath();
      c.moveTo(0, -r0 * 0.7);
      c.bezierCurveTo(r0 * 0.6, -r0 * 1.2, r0 * 1.3, -r0 * 0.5, r0, r0 * 0.4);
      c.bezierCurveTo(r0 * 0.8, r0 * 1.05, r0 * 0.3, r0 * 1.1, 0, r0 * 0.9);
      c.bezierCurveTo(-r0 * 0.3, r0 * 1.1, -r0 * 0.8, r0 * 1.05, -r0, r0 * 0.4);
      c.bezierCurveTo(-r0 * 1.3, -r0 * 0.5, -r0 * 0.6, -r0 * 1.2, 0, -r0 * 0.7);
      shape(ORG, 0.4, 0.88, 1.4);
      c.beginPath();
      c.ellipse(0, r0 * 0.1, r0 * 0.25, r0 * 0.45, 0, 0, TAU);
      shape(ORG, 0.25, 0);
      c.beginPath();
      c.moveTo(0, -r0 * 0.7);
      c.lineTo(r0 * 0.15, -r0 * 1.15);
      shape(ORG, 0, 0.9, 1.4);
    });

    // sneakers
    const shoe = (u: number, v: number, rot: number) =>
      at(u, v, rot, () => {
        const l = sw * 0.33;
        const w = sh * 0.13;
        const outline = (sc: number) => {
          c.beginPath();
          c.moveTo((-l / 2) * sc, 0);
          c.bezierCurveTo((-l / 2) * sc, -w * 0.46 * sc, -l * 0.15 * sc, -w * 0.42 * sc, l * 0.1 * sc, -w * 0.5 * sc);
          c.bezierCurveTo(l * 0.4 * sc, -w * 0.58 * sc, (l / 2) * sc, -w * 0.3 * sc, (l / 2) * sc, 0);
          c.bezierCurveTo((l / 2) * sc, w * 0.3 * sc, l * 0.4 * sc, w * 0.58 * sc, l * 0.1 * sc, w * 0.5 * sc);
          c.bezierCurveTo(-l * 0.15 * sc, w * 0.42 * sc, (-l / 2) * sc, w * 0.46 * sc, (-l / 2) * sc, 0);
          c.closePath();
        };
        outline(1);
        shape(ORG, 0.28, 0.9, 2.2);
        outline(0.8);
        shape(ORG, 0.1, 0.35, 1);
        c.beginPath();
        for (let i = 0; i < 5; i++) {
          const x = -l * 0.05 + i * l * 0.07;
          c.moveTo(x, -w * 0.22);
          c.lineTo(x + l * 0.07, w * 0.22);
          c.moveTo(x, w * 0.22);
          c.lineTo(x + l * 0.07, -w * 0.22);
        }
        shape(ORG, 0, 0.42, 1);
        for (let i = 0; i < 5; i++) {
          const x = -l * 0.05 + i * l * 0.07;
          for (const s of [-1, 1]) {
            c.beginPath();
            c.arc(x, s * w * 0.25, 1.5, 0, TAU);
            shape(MET, 0.95, 0);
          }
        }
      });
    shoe(0.765, 0.705, 0.02);
    shoe(0.765, 0.87, Math.PI + 0.03);
  }

  function belt(xray: boolean, off: number) {
    const { W, beltY, beltH } = L;
    const top = beltH * 0.42;
    const o = off % 30;
    ctx.lineWidth = 1;
    ctx.strokeStyle = xray ? `rgba(${RAY},0.22)` : "rgba(255,255,255,0.07)";
    ctx.beginPath();
    for (let x = -30 + o; x < W + 30; x += 30) {
      ctx.moveTo(x, beltY + 2);
      ctx.lineTo(x - 6, beltY + top);
      if (!xray) {
        ctx.moveTo(x - 6, beltY + top + 1);
        ctx.lineTo(x - 6, beltY + beltH - 2);
      }
    }
    ctx.stroke();
  }

  function tag(x: number, swing: number, xray: boolean) {
    const { sw, sh, handleH, caseTop } = L;
    ctx.save();
    ctx.translate(x + sw * 0.6, caseTop + handleH * 0.45);
    ctx.rotate(swing);
    const tw = sh * 0.13;
    const th = sh * 0.2;
    const drop = sh * 0.07;
    ctx.lineWidth = 1;
    if (xray) {
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = `rgba(${ORG},0.5)`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, drop);
      ctx.stroke();
      rr(ctx, -tw / 2, drop, tw, th, 3);
      ctx.fillStyle = `rgba(${ORG},0.16)`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${ORG},0.6)`;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, drop + tw * 0.25, tw * 0.1, 0, TAU);
      ctx.strokeStyle = `rgba(${MET},0.95)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(240,230,210,0.8)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, drop);
      ctx.stroke();
      ctx.shadowColor = "rgba(0,0,0,0.35)";
      ctx.shadowBlur = 4 * L.dpr;
      ctx.shadowOffsetY = 2 * L.dpr;
      rr(ctx, -tw / 2, drop, tw, th, 3);
      ctx.fillStyle = "#f4ecd9";
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#d9433f";
      ctx.fillRect(-tw / 2, drop + th * 0.42, tw, th * 0.14);
      ctx.fillStyle = "#c7b99b";
      ctx.beginPath();
      ctx.arc(0, drop + tw * 0.25, tw * 0.1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#2a2a2e";
      ctx.font = `700 ${tw * 0.26}px "Space Grotesk", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("KX", 0, drop + th * 0.72);
      ctx.font = `600 ${tw * 0.17}px "JetBrains Mono", monospace`;
      ctx.fillText("042", 0, drop + th * 0.88);
    }
    ctx.restore();
  }

  function hitTest(cx: number, x: number, y: number): Pick<Item, "name" | "kind" | "flag"> | null {
    const { sw, sh, handleH, caseTop } = L;
    const u = (x - cx) / sw;
    const v = (y - caseTop - handleH) / sh;
    if (u < 0 || u > 1 || v < -0.05 || v > 1) return null;
    let best: Item | null = null;
    let area = 9;
    for (const it of ITEMS) {
      const [u0, v0, u1, v1] = it.box;
      if (u >= u0 && u <= u1 && v >= v0 && v <= v1) {
        const a = (u1 - u0) * (v1 - v0);
        if (a < area) {
          area = a;
          best = it;
        }
      }
    }
    return best || { name: "CLOTHING", kind: "ORGANIC" };
  }

  function drawReadout(alpha: number) {
    if (!readout || alpha < 0.01) return;
    const { W, H, r } = L;
    const it = readout;
    const text = `${it.name} · ${it.kind}`;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '500 11px "Share Tech Mono", "JetBrains Mono", monospace';
    spacing(ctx, 0.8);
    const tw = ctx.measureText(text).width + (it.flag ? 18 : 0);
    const cw = tw + 30;
    const ch = 24;
    let sx = 1;
    let sy = 1;
    if (lens.x + r * 0.72 + 14 + cw > W - 8) sx = -1;
    if (lens.y + r * 0.72 + 14 + ch > H - 8) sy = -1;
    const ax = lens.x + sx * r * 0.72;
    const ay = lens.y + sy * r * 0.72;
    const bx = ax + sx * 14;
    const by = ay + sy * 14;
    const x0 = kitClamp(sx > 0 ? bx : bx - cw, 8, W - cw - 8);
    const y0 = kitClamp(sy > 0 ? by - 2 : by - ch + 2, 8, H - ch - 8);
    const rgb = KIND_RGB[it.kind];
    const edge = it.flag ? "255,93,108" : rgb;
    ctx.strokeStyle = `rgba(${edge},0.85)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    rr(ctx, x0, y0, cw, ch, 6);
    ctx.fillStyle = kitAlpha(kitShade(C.screen, -0.58), 0.92);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.beginPath();
    ctx.arc(x0 + 12, y0 + ch / 2, 3.5, 0, TAU);
    ctx.fill();
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    let tx = x0 + 22;
    if (it.flag) {
      ctx.fillStyle = "#ff5d6c";
      ctx.fillText("⚠", tx, y0 + ch / 2 + 0.5);
      tx += 16;
    }
    ctx.fillStyle = it.flag ? "#ffd6da" : "rgba(225,235,255,0.95)";
    ctx.fillText(text, tx, y0 + ch / 2 + 0.5);
    spacing(ctx, 0);
    ctx.restore();
  }

  function rim(x: number, y: number, r: number, t: number) {
    // inner vignette + glass edge
    const v = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = v;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.lineWidth = r * 0.05;
    ctx.strokeStyle = kitAlpha(C.lens, 0.28);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.975, 0, TAU);
    ctx.stroke();
    // steel ring
    const lw = Math.max(5, r * 0.08);
    const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, "#f4f6fa");
    g.addColorStop(0.3, "#9aa1ae");
    g.addColorStop(0.62, "#353a45");
    g.addColorStop(1, "#c9ced8");
    ctx.lineWidth = lw;
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r + lw / 2, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.arc(x, y, r + lw, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = kitAlpha(kitShade(C.lens, 0.2), 0.65);
    ctx.beginPath();
    ctx.arc(x, y, r + 0.5, 0, TAU);
    ctx.stroke();
    // ticks on the ring
    ctx.strokeStyle = "rgba(20,24,30,0.55)";
    ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      const r0 = r + lw * 0.25;
      const r1 = r + lw * (i % 4 ? 0.55 : 0.85);
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
      ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    }
    ctx.stroke();
    // specular
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.04;
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.86, Math.PI * 1.1, Math.PI * 1.36);
    ctx.stroke();
    ctx.lineWidth = r * 0.02;
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.beginPath();
    ctx.arc(x, y, r * 0.86, Math.PI * 1.42, Math.PI * 1.46);
    ctx.stroke();
    ctx.lineCap = "butt";
    // reticle
    ctx.strokeStyle = kitAlpha(kitShade(C.lens, 0.35), 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    const arms: [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of arms) {
      ctx.moveTo(x + dx * 4, y + dy * 4);
      ctx.lineTo(x + dx * 10, y + dy * 10);
    }
    ctx.stroke();
    // REC dot
    const on = Math.sin(t * 5) > -0.2;
    ctx.fillStyle = on ? "rgba(255,80,90,0.95)" : "rgba(255,80,90,0.25)";
    ctx.beginPath();
    ctx.arc(x - r * 0.48, y - r * 0.56, 2.6, 0, TAU);
    ctx.fill();
    ctx.font = '500 9px "Share Tech Mono", monospace';
    ctx.fillStyle = kitAlpha(kitShade(C.lens, 0.55), 0.75);
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("XR-7", x - r * 0.48 + 6, y - r * 0.56 + 0.5);
  }

  view.onResize(layout);
  whenFontsReady(kit, "luggage-scan-fonts", FONT_CSS, FONT_SPECS, layout);

  return {
    frame(t, dt) {
      const { W, H, sw, sh, spW, spH, caseTop, handleH, r, dpr } = L;
      // The belt brings the case to the middle, stops while it's scanned (as long as you're looking), then moves on.
      const centre = W / 2 - sw / 2;
      const vmax = 85;
      if (bagX === null) bagX = centre;
      if (phase === "in") {
        const d = centre - bagX;
        v = Math.min(vmax, Math.sqrt(2 * 70 * Math.max(0, d)));
        bagX += v * dt;
        if (d <= 0.6) {
          bagX = centre;
          v = 0;
          held = 0;
          phase = "hold";
        }
      } else if (phase === "hold") {
        v = 0;
        if (!p.inside) held += dt;
        if (held > 5.5) phase = "out";
      } else {
        v = Math.min(vmax, v + 55 * dt);
        bagX += v * dt;
        if (bagX > W + 30) {
          bagX = -sw - 30;
          phase = "in";
        }
      }
      travelled += v * dt;
      const cx = bagX;

      let tx: number;
      let ty: number;
      if (p.inside) {
        tx = p.x;
        ty = p.y;
      } else {
        tx = kitClamp(cx + sw * 0.5 + Math.sin(t * 0.62) * sw * 0.3, r * 0.7, W - r * 0.7);
        ty = caseTop + handleH + sh * 0.5 + Math.sin(t * 1.1) * sh * 0.24;
      }
      if (!lens.init) {
        lens.x = tx;
        lens.y = ty;
        lens.init = true;
      }
      lens.x = kitSmooth(lens.x, tx, p.inside ? 16 : 3, dt);
      lens.y = kitSmooth(lens.y, ty, p.inside ? 16 : 3, dt);
      const swing = Math.sin(t * 1.8) * 0.14 + Math.sin(t * 0.7) * 0.06;
      const M = 1.1;

      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(bgN.c, 0, 0, W, H);
      belt(false, travelled);
      ctx.drawImage(caseN.c, cx, caseTop, spW, spH);
      tag(cx, swing, false);

      // HUD
      ctx.font = '500 10.5px "Share Tech Mono", "JetBrains Mono", monospace';
      spacing(ctx, 1);
      const narrow = W < 540;
      ctx.textAlign = narrow ? "left" : "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(200,215,240,0.55)";
      ctx.fillText(phase === "hold" ? "BELT STOPPED · SCANNING" : `BELT ${(v / 160).toFixed(2)} m/s`, narrow ? 18 : W - 18, narrow ? 62 : 31);
      spacing(ctx, 0);

      lensShadow(ctx, lens.x, lens.y, r, dpr);
      ctx.save();
      ctx.beginPath();
      ctx.arc(lens.x, lens.y, r, 0, TAU);
      ctx.clip();
      ctx.translate(lens.x, lens.y);
      ctx.scale(M, M);
      ctx.translate(-lens.x, -lens.y);
      ctx.drawImage(bgX.c, 0, 0, W, H);
      belt(true, travelled);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(caseX.c, cx, caseTop, spW, spH);
      ctx.globalCompositeOperation = "source-over";
      tag(cx, swing, true);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.arc(lens.x, lens.y, r, 0, TAU);
      ctx.clip();
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      for (let y = Math.floor(lens.y - r); y < lens.y + r; y += 3) ctx.fillRect(lens.x - r, y, r * 2, 1);
      const sy = lens.y - r + ((t * 0.7) % 1) * r * 2.4;
      const g = ctx.createLinearGradient(0, sy - 26, 0, sy + 2);
      g.addColorStop(0, kitAlpha(C.lens, 0));
      g.addColorStop(0.85, kitAlpha(C.lens, 0.12));
      g.addColorStop(1, kitAlpha(kitShade(C.lens, 0.6), 0.75));
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.fillRect(lens.x - r, sy - 26, r * 2, 28);
      ctx.restore();

      rim(lens.x, lens.y, r, t);

      const hit = hitTest(cx, lens.x, lens.y);
      if (hit) readout = hit;
      readA = kitSmooth(readA, hit ? 1 : 0, 10, dt);
      drawReadout(readA);
    },
  };
}

export default LuggageScan;
