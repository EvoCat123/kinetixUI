"use client";

/**
 * ComicBalloons — Speech balloons popping onto a halftone comic panel, lettered in as they're said.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#bubble-chat
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitLerp, kitMount, kitRand, kitRgb, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const comicBalloonsColors = {
  /** The sky behind the two characters, with its halftone dots. */
  sky: "#2a9fe6",
  /** Pip, the cat on the left. */
  cat: "#ffc93c",
  /** Bolt, the robot on the right. */
  robot: "#ef3b4a",
  /** The speech balloons. */
  balloon: "#fffef8",
  /** The caption box in the corner. */
  caption: "#ffe14d",
};
export type ComicBalloonsColors = typeof comicBalloonsColors;

export interface ComicBalloonsProps {
  /** Change any of its colours; the rest keep their defaults (see comicBalloonsColors). */
  colors?: Partial<ComicBalloonsColors>;
  className?: string;
  style?: CSSProperties;
}

export function ComicBalloons({ colors, className, style }: ComicBalloonsProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...comicBalloonsColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as ComicBalloonsColors;
    return kitMount(el, (kit) => comicBalloons(kit, c));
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

type BalloonKind = "say" | "think" | "shout" | "whisper";

interface ComicLine {
  who: 0 | 1;
  kind: BalloonKind;
  text: string;
}

interface Balloon extends ComicLine {
  born: number;
  dying: number;
  seed: number;
  wordCount: number;
}

interface ComicChar {
  x: number;
  y: number;
  bobAt: number;
  jumpAt: number;
  blinkAt: number;
  blinkUntil: number;
  talk: number;
  sway: number;
  swayV: number;
}

interface CharState {
  open: number;
  bob: number;
  blink: boolean;
  shocked: boolean;
  tremble: number;
  look: [number, number];
}

interface BalloonGeom {
  f: number;
  rx: number;
  ry: number;
  cx: number;
  cy: number;
  words: { text: string; idx: number; x: number; y: number }[];
  tip: { x: number; y: number };
}

const COMIC_SCRIPT: ComicLine[] = [
  { who: 0, kind: "say", text: "I MADE A NEW BUTTON." },
  { who: 1, kind: "say", text: "NEAT! WHAT DOES IT DO?" },
  { who: 0, kind: "say", text: "IT ANIMATES." },
  { who: 1, kind: "think", text: "ANIMATES... WHAT, EXACTLY?" },
  { who: 0, kind: "say", text: "EVERYTHING." },
  { who: 1, kind: "shout", text: "WHAT?!" },
  { who: 0, kind: "whisper", text: "EVEN THIS BALLOON." },
];

/**
 * Calls `done` once `spec` (a CSS font shorthand) is loaded, or after `maxMs` if it doesn't arrive.
 * Keeps asking while the stylesheet that declares the font is still on its way.
 */
function comicWaitForFont(kit: Kit, spec: string, maxMs: number, done: () => void) {
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    done();
  };
  kit.timeout(finish, maxMs);
  const fonts = typeof document !== "undefined" ? document.fonts : undefined;
  if (!fonts || typeof fonts.load !== "function") return finish();
  const attempt = () => {
    if (finished) return;
    fonts.load(spec).then(
      (faces) => (faces.length ? finish() : kit.timeout(attempt, 100)),
      () => kit.timeout(attempt, 100)
    );
  };
  attempt();
}

/** A tone of a colour that keeps its hue: p below 1 lifts it toward white, above 1 deepens it; k then scales it. */
function comicTone(hex: string, p: number, k = 1): string {
  const [r, g, b] = kitRgb(hex);
  const f = (v: number) => 255 * k * Math.pow(v / 255, p);
  return kitHex(f(r), f(g), f(b));
}

function comicBalloons(kit: Kit, pal: ComicBalloonsColors): KitApi {
  const stage = kit.stage;
  // The lettering font, loaded by the component itself.
  kit.css("comic-balloons-font", "@import url('https://fonts.googleapis.com/css2?family=Bangers&display=swap');");
  const view = kit.canvas2d();
  const ctx = view.ctx;
  const ptr = kit.pointer(stage);
  stage.style.cursor = "pointer";
  kit.cleanup(() => (stage.style.cursor = ""));
  let fontReady = false;
  comicWaitForFont(kit, '24px "Bangers"', 2500, () => (fontReady = true));

  const INK = "#141414";
  // The halftone shading and Pip's belly are tones of the characters' own colours.
  const catShade = kitAlpha(comicTone(pal.cat, 2.61, 0.84), 0.6);
  const catBelly = comicTone(pal.cat, 0.31, 0.99);
  const robotShade = kitAlpha(comicTone(pal.robot, 1.52, 0.54), 0.5);
  const FONT = 'Bangers, "Comic Sans MS", "Chalkboard SE", Impact, sans-serif';
  const TAU = Math.PI * 2;
  let P = { x: 0, y: 0, w: 1, h: 1 };
  let fs = 20;
  let R = 50;
  let bgCanvas: HTMLCanvasElement | null = null;
  let now = 0;
  let line = -1;
  let lastAdv = 0;
  let outroAt = 0;
  let captionAt = 0;
  let balloons: Balloon[] = [];
  let seedN = 1;
  const chars: ComicChar[] = [
    { x: 0, y: 0, bobAt: -9, jumpAt: -9, blinkAt: 1.2, blinkUntil: 0, talk: 0, sway: 0, swayV: 0 },
    { x: 0, y: 0, bobAt: -9, jumpAt: -9, blinkAt: 2.3, blinkUntil: 0, talk: 0, sway: 0, swayV: 0 },
  ];

  function layout() {
    const m = view.w < 420 ? 10 : 14;
    P = { x: m, y: m, w: view.w - 2 * m, h: view.h - 2 * m };
    fs = Math.max(15, Math.min(24, P.h * 0.05, P.w * 0.042));
    R = Math.min(P.w * 0.135, P.h * 0.145);
    chars[0].x = P.x + P.w * 0.24;
    chars[0].y = P.y + P.h - R * 1.3;
    chars[1].x = P.x + P.w * 0.76;
    chars[1].y = P.y + P.h - R * 1.45;
  }

  function makeBg(): HTMLCanvasElement {
    const dpr = view.dpr;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(P.w * dpr));
    c.height = Math.max(1, Math.ceil(P.h * dpr));
    const g = c.getContext("2d");
    if (!g) return c;
    g.scale(dpr, dpr);
    const cx = P.w * 0.5;
    const cy = P.h * 0.8;
    const far = Math.hypot(P.w, P.h);
    const grd = g.createRadialGradient(cx, cy, 10, cx, cy, far * 0.75);
    grd.addColorStop(0, comicTone(pal.sky, 0.35, 1.03));
    grd.addColorStop(1, pal.sky);
    g.fillStyle = grd;
    g.fillRect(0, 0, P.w, P.h);
    // sunburst
    const n = 30;
    g.fillStyle = "rgba(255,255,255,0.14)";
    for (let i = 0; i < n; i += 2) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 1) / n) * TAU;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a0) * far, cy + Math.sin(a0) * far);
      g.lineTo(cx + Math.cos(a1) * far, cy + Math.sin(a1) * far);
      g.closePath();
      g.fill();
    }
    // Ben-Day dots, bigger toward the edges
    const cell = Math.max(8, P.w / 62);
    const ang = 0.3;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const D = far * 0.6;
    g.fillStyle = kitAlpha(comicTone(pal.sky, 1.71, 0.86), 0.42);
    g.beginPath();
    for (let v = -D; v < D; v += cell) {
      for (let u = -D; u < D; u += cell) {
        const x = P.w / 2 + u * ca - v * sa;
        const y = P.h / 2 + u * sa + v * ca;
        if (x < -cell || y < -cell || x > P.w + cell || y > P.h + cell) continue;
        const d = Math.hypot((x - cx) / P.w, (y - cy) / P.h);
        const f = kitClamp((d - 0.18) * 1.45, 0, 1);
        const r = cell * 0.5 * f;
        if (r < 0.35) continue;
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, TAU);
      }
    }
    g.fill();
    return c;
  }

  view.onResize(() => {
    layout();
    bgCanvas = makeBg();
  });

  const currentBalloon = (): Balloon | undefined => balloons.filter((b) => !b.dying).slice(-1)[0];
  const lettered = (b: Balloon | undefined) => !b || now > b.born + 0.25 + b.wordCount * 0.11;

  function advance() {
    lastAdv = now;
    if (outroAt) return;
    if (line >= COMIC_SCRIPT.length - 1) {
      outroAt = now;
      balloons.forEach((b) => {
        if (!b.dying) b.dying = now;
      });
      return;
    }
    line++;
    if (line === 0) captionAt = now;
    const L = COMIC_SCRIPT[line];
    balloons.forEach((b) => {
      if (b.who === L.who && !b.dying) b.dying = now;
    });
    balloons.push({ ...L, born: now, dying: 0, seed: seedN++, wordCount: L.text.split(" ").length });
    const c = chars[L.who];
    c.bobAt = now;
    if (L.kind === "shout") c.jumpAt = now;
    c.swayV += L.who === 1 ? 6 : 0;
  }

  kit.on(stage, "click", () => {
    if (now - lastAdv < 0.12) return;
    advance();
  });

  /* ---------- drawing helpers ---------- */
  function rr(x: number, y: number, w: number, h: number, r: number) {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function dots(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    cell: number,
    color: string,
    ffn: (x: number, y: number) => number
  ) {
    ctx.fillStyle = color;
    ctx.beginPath();
    let row = 0;
    for (let y = y0; y < y1; y += cell, row++) {
      const off = (row % 2) * cell * 0.5;
      for (let x = x0 + off; x < x1; x += cell) {
        const f = ffn(x, y);
        if (f <= 0.05) continue;
        const r = cell * 0.52 * Math.min(1, f);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
    }
    ctx.fill();
  }

  /* Fill a shape, shade its lower right in halftone, then ink it. */
  function shape(build: () => void, fill: string, dotColor: string, x0: number, y0: number, x1: number, y1: number) {
    ctx.beginPath();
    build();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    build();
    ctx.clip();
    const w = x1 - x0;
    const h = y1 - y0;
    dots(x0, y0, x1, y1, R * 0.11, dotColor, (x, y) => (((x - x0) / w) * 0.95 + ((y - y0) / h) * 0.6 - 0.78) * 1.7);
    ctx.restore();
    ctx.beginPath();
    build();
    ctx.stroke();
  }

  function lookVec(c: ComicChar, b: Balloon | undefined): [number, number] {
    let tx: number;
    let ty: number;
    if (ptr.inside) {
      tx = ptr.x;
      ty = ptr.y;
    } else if (b) {
      const g = geom(b);
      tx = g.cx;
      ty = g.cy;
    } else {
      const o = chars[c === chars[0] ? 1 : 0];
      tx = o.x;
      ty = o.y;
    }
    const dx = tx - c.x;
    const dy = ty - c.y;
    const d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  }

  function charState(i: 0 | 1, t: number): CharState {
    const c = chars[i];
    const cur = currentBalloon();
    const speaking = !!cur && cur.who === i && !lettered(cur);
    c.talk = kitSmooth(c.talk, speaking ? 1 : 0, 14, 1 / 60);
    const open = c.talk * (0.45 + 0.55 * Math.abs(Math.sin(t * 17 + i)));
    const k = kitClamp((t - c.bobAt) / 0.38);
    let bob = -Math.sin(k * Math.PI) * R * 0.1;
    const j = kitClamp((t - c.jumpAt) / 0.5);
    bob -= Math.sin(j * Math.PI) * R * 0.35;
    if (t > c.blinkAt) {
      c.blinkUntil = t + 0.13;
      c.blinkAt = t + 2 + Math.random() * 3;
    }
    const shocked = i === 1 && !!cur && cur.kind === "shout" && !cur.dying;
    const tremble = shocked ? Math.sin(t * 70) * R * 0.025 : 0;
    return { open, bob, blink: t < c.blinkUntil, shocked, tremble, look: lookVec(c, cur) };
  }

  function eyes(ex: number, ey: number, rx: number, ry: number, pr: number, st: CharState) {
    for (const s of [-1, 1]) {
      const x = s * ex;
      ctx.beginPath();
      if (st.blink) {
        ctx.moveTo(x - rx, ey);
        ctx.quadraticCurveTo(x, ey + ry * 0.45, x + rx, ey);
        ctx.stroke();
        continue;
      }
      ctx.ellipse(x, ey, rx, ry, 0, 0, TAU);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.stroke();
      const px = x + st.look[0] * rx * 0.38;
      const py = ey + st.look[1] * ry * 0.34;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TAU);
      ctx.fillStyle = INK;
      ctx.fill();
      if (pr > R * 0.06) {
        ctx.beginPath();
        ctx.arc(px + pr * 0.35, py - pr * 0.4, pr * 0.32, 0, TAU);
        ctx.fillStyle = "#fff";
        ctx.fill();
      }
    }
  }

  function drawPip(t: number) {
    const c = chars[0];
    const st = charState(0, t);
    const r = R;
    ctx.save();
    ctx.translate(c.x, c.y + st.bob);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, r * 0.065);
    ctx.strokeStyle = INK;
    const Y = pal.cat;
    const S = catShade;
    shape(() => rr(-0.82 * r, 0.6 * r, 1.64 * r, 2.4 * r, 0.55 * r), Y, S, -0.82 * r, 0.6 * r, 0.82 * r, 2.4 * r);
    ctx.beginPath();
    ctx.ellipse(0, 1.3 * r, 0.42 * r, 0.42 * r, 0, 0, TAU);
    ctx.fillStyle = catBelly;
    ctx.fill();
    for (const s of [-1, 1]) {
      const ear = () => {
        ctx.moveTo(s * 0.94 * r, -0.28 * r);
        ctx.lineTo(s * 0.72 * r, -1.26 * r);
        ctx.lineTo(s * 0.16 * r, -0.84 * r);
        ctx.closePath();
      };
      shape(ear, Y, S, Math.min(s * 0.94 * r, s * 0.16 * r), -1.26 * r, Math.max(s * 0.94 * r, s * 0.16 * r), -0.28 * r);
      ctx.beginPath();
      ctx.moveTo(s * 0.78 * r, -0.5 * r);
      ctx.lineTo(s * 0.68 * r, -1.02 * r);
      ctx.lineTo(s * 0.36 * r, -0.8 * r);
      ctx.closePath();
      ctx.fillStyle = "#ff8fa3";
      ctx.fill();
    }
    shape(() => ctx.ellipse(0, 0, 1.04 * r, 0.9 * r, 0, 0, TAU), Y, S, -1.04 * r, -0.9 * r, 1.04 * r, 0.9 * r);
    // cheeks
    ctx.fillStyle = "rgba(255,110,140,0.45)";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * 0.64 * r, 0.3 * r, 0.15 * r, 0.09 * r, 0, 0, TAU);
      ctx.fill();
    }
    ctx.lineWidth = Math.max(2.4, r * 0.05);
    eyes(0.38 * r, -0.1 * r, 0.25 * r, 0.31 * r, 0.13 * r, st);
    // nose
    ctx.beginPath();
    ctx.moveTo(-0.08 * r, 0.14 * r);
    ctx.lineTo(0.08 * r, 0.14 * r);
    ctx.lineTo(0, 0.24 * r);
    ctx.closePath();
    ctx.fillStyle = "#ff6f8e";
    ctx.fill();
    ctx.stroke();
    // mouth
    if (st.open > 0.08) {
      ctx.beginPath();
      ctx.ellipse(0, 0.42 * r, 0.17 * r, 0.06 * r + 0.16 * r * st.open, 0, 0, TAU);
      ctx.fillStyle = "#7a1426";
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-0.17 * r, 0.33 * r);
      ctx.quadraticCurveTo(-0.08 * r, 0.44 * r, 0, 0.33 * r);
      ctx.quadraticCurveTo(0.08 * r, 0.44 * r, 0.17 * r, 0.33 * r);
      ctx.stroke();
    }
    // whiskers
    ctx.lineWidth = Math.max(1.6, r * 0.03);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 0.56 * r, 0.2 * r);
      ctx.lineTo(s * 1.2 * r, 0.1 * r);
      ctx.moveTo(s * 0.56 * r, 0.3 * r);
      ctx.lineTo(s * 1.22 * r, 0.34 * r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBolt(t: number) {
    const c = chars[1];
    const st = charState(1, t);
    const r = R;
    // antenna spring
    const dt = 1 / 60;
    c.swayV += (-c.sway * 90 - c.swayV * 5) * dt;
    c.sway += c.swayV * dt;
    ctx.save();
    ctx.translate(c.x + st.tremble, c.y + st.bob);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, r * 0.065);
    ctx.strokeStyle = INK;
    const RED = pal.robot;
    const S = robotShade;
    shape(() => rr(-0.95 * r, 0.66 * r, 1.9 * r, 2.4 * r, 0.22 * r), RED, S, -0.95 * r, 0.66 * r, 0.95 * r, 2.4 * r);
    // chest panel
    ctx.beginPath();
    rr(-0.55 * r, 0.95 * r, 1.1 * r, 0.52 * r, 0.1 * r);
    ctx.fillStyle = "#262b36";
    ctx.fill();
    ctx.stroke();
    ["#ffe14d", "#3ee07c", "#39b6f2"].forEach((col, i) => {
      ctx.beginPath();
      ctx.arc((i - 1) * 0.3 * r, 1.21 * r, 0.085 * r, 0, TAU);
      ctx.globalAlpha = 0.45 + 0.55 * (Math.sin(t * 5 + i * 2.1) > 0 ? 1 : 0.25);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    // neck
    ctx.beginPath();
    rr(-0.24 * r, 0.46 * r, 0.48 * r, 0.26 * r, 0.05 * r);
    ctx.fillStyle = "#9aa5b1";
    ctx.fill();
    ctx.stroke();
    // antenna
    const sway = c.sway * r * 0.05 + Math.sin(t * 2.4) * r * 0.05;
    ctx.beginPath();
    ctx.moveTo(0, -0.88 * r);
    ctx.quadraticCurveTo(sway * 0.3, -1.2 * r, sway, -1.42 * r);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sway, -1.5 * r, 0.13 * r, 0, TAU);
    ctx.fillStyle = "#ffe14d";
    ctx.fill();
    ctx.stroke();
    // side bolts
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 1.04 * r, -0.12 * r, 0.14 * r, 0, TAU);
      ctx.fillStyle = "#9aa5b1";
      ctx.fill();
      ctx.stroke();
    }
    shape(() => rr(-1.0 * r, -0.9 * r, 2.0 * r, 1.58 * r, 0.3 * r), RED, S, -1.0 * r, -0.9 * r, 1.0 * r, 0.68 * r);
    ctx.lineWidth = Math.max(2.4, r * 0.05);
    ctx.beginPath();
    rr(-0.78 * r, -0.66 * r, 1.56 * r, 1.1 * r, 0.22 * r);
    ctx.fillStyle = "#f1f4f8";
    ctx.fill();
    ctx.stroke();
    const er = st.shocked ? 0.31 * r : 0.24 * r;
    eyes(0.37 * r, -0.24 * r, er, er, st.shocked ? 0.055 * r : 0.11 * r, st);
    // grill mouth
    const mh = st.shocked ? 0.3 * r : 0.13 * r + 0.15 * r * st.open;
    ctx.beginPath();
    rr(-0.36 * r, 0.1 * r, 0.72 * r, mh, 0.06 * r);
    ctx.fillStyle = "#262b36";
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = Math.max(1.2, r * 0.025);
    ctx.beginPath();
    for (let i = 1; i < 5; i++) {
      const x = -0.36 * r + (0.72 * r * i) / 5;
      ctx.moveTo(x, 0.1 * r + 3);
      ctx.lineTo(x, 0.1 * r + mh - 3);
    }
    ctx.stroke();
    ctx.restore();
  }

  function speedLines(t: number, alpha: number) {
    const c = chars[1];
    const rnd = kitRand(1 + Math.floor(t * 9));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = INK;
    const far = Math.hypot(P.w, P.h);
    ctx.beginPath();
    for (let i = 0; i < 44; i++) {
      const a = rnd() * TAU;
      const w = 0.008 + rnd() * 0.02;
      const r0 = R * (1.9 + rnd() * 1.4);
      ctx.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0);
      ctx.lineTo(c.x + Math.cos(a - w) * far, c.y + Math.sin(a - w) * far);
      ctx.lineTo(c.x + Math.cos(a + w) * far, c.y + Math.sin(a + w) * far);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
  }

  /* ---------- balloons ---------- */
  function geom(b: Balloon): BalloonGeom {
    const k = b.kind;
    const f = fs * (k === "shout" ? 1.8 : k === "whisper" ? 0.88 : 1);
    ctx.font = `${f}px ${FONT}`;
    const maxW = P.w * (k === "shout" ? 0.5 : 0.38);
    const space = ctx.measureText(" ").width;
    const words = b.text.split(" ");
    const lines: { items: { w: number; text: string; idx: number }[]; w: number }[] = [];
    let cur: { w: number; text: string; idx: number }[] = [];
    let curW = 0;
    words.forEach((w, i) => {
      const ww = ctx.measureText(w).width;
      if (cur.length && curW + space + ww > maxW) {
        lines.push({ items: cur, w: curW });
        cur = [];
        curW = 0;
      }
      cur.push({ w: ww, text: w, idx: i });
      curW += (cur.length > 1 ? space : 0) + ww;
    });
    if (cur.length) lines.push({ items: cur, w: curW });
    const lh = f * 1.06;
    const textW = Math.max(...lines.map((l) => l.w));
    const textH = lines.length * lh;
    let rx = textW / 2 + f * 1.0;
    let ry = textH / 2 + f * 0.82;
    if (k === "think") {
      rx += f * 0.35;
      ry += f * 0.3;
    }
    if (k === "shout") {
      rx += f * 0.45;
      ry += f * 0.55;
    }
    const capH = fs * 1.7 + 12;
    let cx: number;
    let cy: number;
    if (k === "shout") {
      cx = P.x + P.w * 0.6;
      cy = P.y + P.h * 0.32;
    } else if (b.who === 0) {
      cx = P.x + 18 + rx;
      cy = P.y + capH + 16 + ry;
    } else {
      cx = P.x + P.w - 18 - rx;
      cy = P.y + P.h * 0.29 + ry;
    }
    cx = kitClamp(cx, P.x + rx + 10, P.x + P.w - rx - 10);
    cy = kitClamp(cy, P.y + ry + 10, P.y + P.h - ry - 10);
    const out: BalloonGeom["words"] = [];
    lines.forEach((l, li) => {
      let x = cx - l.w / 2;
      const y = cy - textH / 2 + lh * (li + 0.5) + f * 0.04;
      l.items.forEach((it) => {
        out.push({ text: it.text, idx: it.idx, x: x + it.w / 2, y });
        x += it.w + space;
      });
    });
    const ch = chars[b.who];
    const tip = b.who === 0 ? { x: ch.x + R * 0.3, y: ch.y - R * 1.32 } : { x: ch.x - R * 0.55, y: ch.y - R * 1.08 };
    return { f, rx, ry, cx, cy, words: out, tip };
  }

  function tailPath(g: BalloonGeom, inset: number) {
    const a = Math.atan2((g.tip.y - g.cy) / g.ry, (g.tip.x - g.cx) / g.rx);
    const w = 0.2;
    const p1 = { x: g.cx + Math.cos(a - w) * g.rx * inset, y: g.cy + Math.sin(a - w) * g.ry * inset };
    const p2 = { x: g.cx + Math.cos(a + w) * g.rx * inset, y: g.cy + Math.sin(a + w) * g.ry * inset };
    const bend = 0.18;
    const nx = -(g.tip.y - g.cy);
    const ny = g.tip.x - g.cx;
    const nl = Math.hypot(nx, ny) || 1;
    const len = Math.hypot(g.tip.x - g.cx, g.tip.y - g.cy) * bend;
    const ox = (nx / nl) * len;
    const oy = (ny / nl) * len;
    ctx.moveTo(p1.x, p1.y);
    ctx.quadraticCurveTo((p1.x + g.tip.x) / 2 + ox, (p1.y + g.tip.y) / 2 + oy, g.tip.x, g.tip.y);
    ctx.quadraticCurveTo((p2.x + g.tip.x) / 2 + ox * 0.6, (p2.y + g.tip.y) / 2 + oy * 0.6, p2.x, p2.y);
    ctx.closePath();
  }

  function jagged(g: BalloonGeom, seed: number) {
    const rnd = kitRand(seed * 977 + 13);
    const N = 22;
    const ta = Math.atan2((g.tip.y - g.cy) / g.ry, (g.tip.x - g.cx) / g.rx);
    let tipI = Math.round((((ta + TAU) % TAU) / TAU) * N);
    if (tipI % 2) tipI++;
    tipI %= N;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      const r = i % 2 === 0 ? 1.13 + rnd() * 0.1 : 0.84 + rnd() * 0.05;
      let x = g.cx + Math.cos(a) * g.rx * r;
      let y = g.cy + Math.sin(a) * g.ry * r;
      if (i === tipI) {
        x = g.tip.x;
        y = g.tip.y;
      }
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function cloud(g: BalloonGeom, seed: number, mode: "shadow" | "draw") {
    const rnd = kitRand(seed * 331 + 7);
    const per = Math.PI * (3 * (g.rx + g.ry) - Math.sqrt((3 * g.rx + g.ry) * (g.rx + 3 * g.ry)));
    const n = Math.max(9, Math.round(per / (g.f * 1.5)));
    const bumps: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      bumps.push([g.cx + Math.cos(a) * g.rx * 0.9, g.cy + Math.sin(a) * g.ry * 0.9, g.f * (0.82 + rnd() * 0.3)]);
    }
    // trail of little thought circles toward the head
    const a = Math.atan2(g.tip.y - g.cy, g.tip.x - g.cx);
    const ex = g.cx + Math.cos(a) * g.rx;
    const ey = g.cy + Math.sin(a) * g.ry;
    const trail: [number, number, number][] = [
      [kitLerp(ex, g.tip.x, 0.28), kitLerp(ey, g.tip.y, 0.28), g.f * 0.42],
      [kitLerp(ex, g.tip.x, 0.62), kitLerp(ey, g.tip.y, 0.62), g.f * 0.3],
      [kitLerp(ex, g.tip.x, 0.92), kitLerp(ey, g.tip.y, 0.92), g.f * 0.19],
    ];
    if (mode === "shadow") {
      ctx.beginPath();
      bumps.concat(trail).forEach(([x, y, r]) => {
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      });
      ctx.ellipse(g.cx, g.cy, g.rx * 0.95, g.ry * 0.95, 0, 0, TAU);
      ctx.fill();
      return;
    }
    bumps.forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.stroke();
    });
    ctx.beginPath();
    bumps.forEach(([x, y, r]) => {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, TAU);
    });
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(g.cx, g.cy, g.rx * 0.95, g.ry * 0.95, 0, 0, TAU);
    ctx.fill();
    trail.forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.stroke();
    });
  }

  const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(13 * x));

  function drawBalloon(b: Balloon, t: number) {
    const g = geom(b);
    let s = spring(t - b.born);
    let alpha = 1;
    if (b.dying) {
      const k = kitClamp((t - b.dying) / 0.2);
      s *= 1 - k * k;
      alpha = 1 - k;
    }
    if (s <= 0.001) return;
    let ox = 0;
    let oy = 0;
    if (b.kind === "shout" && !b.dying) {
      const e = 1 + 1.5 * Math.max(0, 1 - (t - b.born) / 0.6);
      ox = Math.sin(t * 57) * 2.2 * e;
      oy = Math.cos(t * 49) * 2 * e;
      s *= 1 + 0.025 * Math.sin(t * 28);
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(g.cx + ox, g.cy + oy);
    ctx.scale(s, s);
    ctx.translate(-g.cx, -g.cy);
    ctx.lineJoin = b.kind === "shout" ? "miter" : "round";
    ctx.lineWidth = Math.max(2.6, fs * 0.15);
    ctx.strokeStyle = INK;

    // hard pop-art shadow
    ctx.save();
    ctx.translate(4, 5);
    ctx.fillStyle = "rgba(10,10,10,0.88)";
    if (b.kind === "think") cloud(g, b.seed, "shadow");
    else if (b.kind === "shout") {
      ctx.beginPath();
      jagged(g, b.seed);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, TAU);
      tailPath(g, 0.92);
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = pal.balloon;
    if (b.kind === "think") {
      cloud(g, b.seed, "draw");
    } else if (b.kind === "shout") {
      ctx.beginPath();
      jagged(g, b.seed);
      ctx.fill();
      ctx.lineWidth *= 1.25;
      ctx.stroke();
    } else {
      if (b.kind === "whisper") ctx.setLineDash([fs * 0.38, fs * 0.3]);
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      tailPath(g, 0.92);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.ellipse(g.cx, g.cy, g.rx, g.ry, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      tailPath(g, 0.9);
      ctx.fill();
    }

    // lettering, one word at a time
    ctx.font = `${g.f}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    g.words.forEach((w) => {
      const wt = b.born + 0.22 + w.idx * 0.11;
      if (t < wt) return;
      const k = kitClamp((t - wt) / 0.14);
      const sc = 1 + 0.55 * (1 - k) * (1 - k);
      ctx.save();
      ctx.globalAlpha = alpha * k;
      ctx.translate(w.x, w.y);
      ctx.scale(sc, sc);
      if (b.kind === "shout") {
        ctx.lineWidth = g.f * 0.14;
        ctx.strokeStyle = INK;
        ctx.strokeText(w.text, 0, 0);
        ctx.fillStyle = "#e5202e";
      } else {
        ctx.fillStyle = b.kind === "whisper" ? "#3a3a3a" : INK;
      }
      ctx.fillText(w.text, 0, 0);
      ctx.restore();
    });
    ctx.restore();
  }

  function drawCaption(t: number) {
    if (!captionAt) return;
    let s = spring(t - captionAt);
    if (outroAt) s *= 1 - kitClamp((t - outroAt) / 0.2);
    if (s <= 0.001) return;
    const f = fs * 0.78;
    ctx.font = `${f}px ${FONT}`;
    const text = "MEANWHILE, AT KINETIX HQ…";
    const tw = ctx.measureText(text).width;
    const x = P.x + 10;
    const y = P.y + 10;
    const w = tw + f * 1.2;
    const h = f * 1.7;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, s);
    ctx.fillStyle = "rgba(10,10,10,0.88)";
    ctx.fillRect(3, 4, w, h);
    ctx.fillStyle = pal.caption;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = Math.max(2.4, fs * 0.13);
    ctx.strokeStyle = INK;
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, f * 0.6, h / 2 + f * 0.05);
    ctx.restore();
  }

  function drawHint(t: number) {
    const cur = currentBalloon();
    if (outroAt || !cur || !lettered(cur)) return;
    const k = kitClamp((t - (cur.born + 0.25 + cur.wordCount * 0.11)) / 0.3);
    const last = line >= COMIC_SCRIPT.length - 1;
    const label = P.w < 420 ? (last ? "AGAIN!" : "CLICK!") : last ? "CLICK TO START AGAIN" : "CLICK FOR THE NEXT LINE";
    const f = fs * 0.7;
    ctx.font = `${f}px ${FONT}`;
    const tw = ctx.measureText(label).width;
    const w = tw + f * 1.4;
    const h = f * 1.6;
    const x = P.x + P.w / 2 - w / 2;
    const y = P.y + P.h - h - 10 + Math.sin(t * 4) * 2;
    ctx.save();
    ctx.globalAlpha = k * (0.75 + 0.25 * Math.sin(t * 4));
    ctx.beginPath();
    rr(x, y, w, h, h / 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2 + f * 0.05);
    ctx.restore();
  }

  return {
    frame(t) {
      now = t;
      // The first line waits for the lettering font (it's usually there long before the half second is up).
      if (line === -1 && !outroAt && fontReady && t - lastAdv > 0.5) advance();
      const cur = currentBalloon();
      if (!outroAt && cur && lettered(cur) && t - lastAdv > 5.5) advance();
      if (outroAt && t - outroAt > 0.6) {
        balloons = [];
        outroAt = 0;
        line = -1;
        lastAdv = t;
      }
      balloons = balloons.filter((b) => !b.dying || t - b.dying < 0.25);

      const shout = balloons.find((b) => b.kind === "shout" && !b.dying);
      const shk = shout ? Math.max(0, 1 - (t - shout.born) / 0.55) : 0;
      const sx = shk * 7 * Math.sin(t * 71);
      const sy = shk * 6 * Math.cos(t * 63);

      ctx.clearRect(0, 0, view.w, view.h);
      ctx.fillStyle = "#fff4dc";
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.save();
      ctx.beginPath();
      ctx.rect(P.x, P.y, P.w, P.h);
      ctx.clip();
      if (bgCanvas) ctx.drawImage(bgCanvas, P.x, P.y, P.w, P.h);
      if (shout) {
        const fadeIn = kitClamp((t - shout.born) / 0.12);
        const calm = 1 - 0.55 * kitClamp((t - shout.born - 1.4) / 0.8);
        speedLines(t, 0.82 * fadeIn * calm);
      }
      drawPip(t);
      drawBolt(t);
      balloons.forEach((b) => drawBalloon(b, t));
      drawCaption(t);
      drawHint(t);
      ctx.restore();
      ctx.lineWidth = view.w < 420 ? 4 : 5;
      ctx.strokeStyle = INK;
      ctx.strokeRect(P.x, P.y, P.w, P.h);
      ctx.restore();
    },
  };
}

export default ComicBalloons;
