"use client";

/**
 * IronFilings — Thousands of iron filings lining up along the field of two draggable bar magnets.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#magnet-board
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitAlpha, kitClamp, kitHex, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const ironFilingsColors = {
  /** The paper the filings lie on. */
  paper: "#ece6da",
  /** The iron filings, darkest where the field is strong. */
  filings: "#202228",
  /** The north half of each magnet. */
  north: "#dc2f2f",
  /** The south half of each magnet. */
  south: "#8f9cab",
};
export type IronFilingsColors = typeof ironFilingsColors;

export interface IronFilingsProps {
  /**
   * How many filings to scatter on the paper (the bristly tufts on the poles come on top).
   * Defaults to one per 48 px² of the board, kept between 2,400 and 6,500.
   */
  filings?: number;
  /** Change any of its colours; the rest keep their defaults (see ironFilingsColors). */
  colors?: Partial<IronFilingsColors>;
  className?: string;
  style?: CSSProperties;
}

export function IronFilings({ filings, colors, className, style }: IronFilingsProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...ironFilingsColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as IronFilingsColors;
    return kitMount(el, (kit) => ironFilings(kit, filings, c));
  }, [filings, palette]);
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

interface Filing {
  x: number;
  y: number;
  len: number;
  /** Current angle and the field's angle here. */
  th: number;
  tg: number;
  rate: number;
  ph: number;
  /** Field strength, 0..1. */
  s: number;
  hide: boolean;
}

/** A filing stuck to a pole: it rides along with its magnet. */
interface Tuft extends Filing {
  mi: number;
  lx: number;
  ly: number;
}

interface BarMagnet {
  fx: number;
  fy: number;
  x: number;
  y: number;
  ang: number;
  lift: number;
  liftT: number;
  flip: { from: number; to: number; t0: number } | null;
}

/** A colour with its red, green and blue scaled by k: above 1 is brighter and keeps the hue. */
function scaled(hex: string, k: number): string {
  const [r, g, b] = kitRgb(hex);
  return kitHex(r * k, g * k, b * k);
}

function ironFilings(kit: Kit, count: number | undefined, pal: IronFilingsColors): KitApi {
  const stage = kit.stage;
  const view = kit.canvas2d();
  const ctx = view.ctx;
  const TAU = Math.PI * 2;
  const BUCKETS = 8;

  let W = 1;
  let H = 1;
  let bg: HTMLCanvasElement | null = null;
  let filings: Filing[] = [];
  let tufts: Tuft[] = [];
  let energy = 1;
  let fieldDirty = true;
  let needDraw = true;
  let clock = 0;
  let drag: { m: BarMagnet; ox: number; oy: number } | null = null;
  let lastTap: { m: BarMagnet | null; t: number; x: number; y: number } = { m: null, t: 0, x: 0, y: 0 };

  // The pole letters: redraw once the typeface is in.
  if (typeof document !== "undefined" && document.fonts) {
    document.fonts
      .load('700 20px "Space Grotesk"')
      .then(() => (needDraw = true))
      .catch(() => {});
    kit.on(document.fonts, "loadingdone", () => (needDraw = true));
  }

  const mags: BarMagnet[] = [
    { fx: 0.3, fy: 0.52, x: 0, y: 0, ang: 0, lift: 0, liftT: 0, flip: null },
    { fx: 0.71, fy: 0.46, x: 0, y: 0, ang: 0.32, lift: 0, liftT: 0, flip: null },
  ];
  let L = 140;
  let T = 38;

  // Shades of the paper for its fibres, grain and the magnets' shadows ("r,g,b" for rgba()).
  const fibre = kitRgb(kitShade(pal.paper, -0.5)).join(",");
  const grain = kitRgb(kitShade(pal.paper, -0.62)).join(",");
  const shade = kitRgb(kitShade(pal.paper, -0.83)).join(",");
  // Each half of a magnet: lit along the top, in shadow along the bottom.
  const northTop = kitShade(scaled(pal.north, 1.16), 0.25);
  const northLow = kitShade(pal.north, -0.36);
  const southTop = kitShade(pal.south, 0.66);
  const southLow = kitShade(pal.south, -0.49);

  function makeBg(): HTMLCanvasElement {
    const dpr = view.dpr;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(W * dpr));
    c.height = Math.max(1, Math.ceil(H * dpr));
    const g = c.getContext("2d");
    if (!g) return c;
    g.scale(dpr, dpr);
    const grd = g.createRadialGradient(W * 0.45, H * 0.4, 20, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.7);
    grd.addColorStop(0, kitShade(pal.paper, 0.45));
    grd.addColorStop(0.6, pal.paper);
    grd.addColorStop(1, kitShade(pal.paper, -0.09));
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    const rnd = kitRand(4242);
    // paper fibres
    g.lineCap = "round";
    for (let i = 0; i < 260; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const a = rnd() * TAU;
      const l = 4 + rnd() * 16;
      g.strokeStyle = `rgba(${fibre},${0.03 + rnd() * 0.05})`;
      g.lineWidth = 0.5 + rnd() * 0.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    // grain
    for (let i = 0; i < (W * H) / 40; i++) {
      g.fillStyle = rnd() < 0.5 ? `rgba(${grain},${rnd() * 0.06})` : `rgba(255,255,255,${rnd() * 0.12})`;
      g.fillRect(rnd() * W, rnd() * H, 1, 1);
    }
    return c;
  }

  function build() {
    const rnd = kitRand(1234);
    const auto = kitClamp((W * H) / 48, 2400, 6500);
    const N = count !== undefined && count > 0 ? Math.min(count, 40000) : auto;
    const sp = Math.sqrt((W * H) / N);
    filings = [];
    for (let y = sp * 0.5; y < H; y += sp) {
      for (let x = sp * 0.5; x < W; x += sp) {
        filings.push({
          x: x + (rnd() - 0.5) * sp * 0.95,
          y: y + (rnd() - 0.5) * sp * 0.95,
          len: sp * (0.5 + rnd() * 0.55),
          th: rnd() * Math.PI,
          tg: 0,
          rate: 5 + rnd() * 9,
          ph: rnd() * TAU,
          s: 0,
          hide: false,
        });
      }
    }
    // bristly tufts that cling to each pole (fewer or more with a filing count of your own)
    const perPole = Math.round(120 * kitClamp(N / auto, 0.25, 1.5));
    tufts = [];
    mags.forEach((_m, mi) => {
      [1, -1].forEach((sg) => {
        for (let i = 0; i < perPole; i++) {
          const a = (rnd() * 2 - 1) * 1.7;
          const r = T * 0.5 * Math.abs(Math.sin(a)) + T * 0.1 + Math.pow(rnd(), 1.5) * T * 0.85;
          tufts.push({
            mi,
            lx: sg * (L / 2 - T * 0.12) + sg * Math.cos(a) * r,
            ly: Math.sin(a) * r,
            x: 0,
            y: 0,
            len: sp * (0.7 + rnd() * 0.65),
            th: rnd() * Math.PI,
            tg: 0,
            rate: 6 + rnd() * 8,
            ph: rnd() * TAU,
            s: 0,
            hide: false,
          });
        }
      });
    });
  }

  function layout(first: boolean) {
    const oldW = W;
    const oldH = H;
    W = view.w;
    H = view.h;
    L = kitClamp(Math.min(W, H) * 0.34, 96, 168);
    T = L * 0.27;
    mags.forEach((m) => {
      if (first) {
        m.x = m.fx * W;
        m.y = m.fy * H;
      } else {
        m.x *= W / oldW;
        m.y *= H / oldH;
      }
    });
    bg = makeBg();
    build();
    fieldDirty = true;
    energy = 1;
    needDraw = true;
  }

  let firstLayout = true;
  view.onResize(() => {
    layout(firstLayout);
    firstLayout = false;
  });

  function charges(): [number, number, number][] {
    const out: [number, number, number][] = [];
    const d = L / 2 - T * 0.32;
    mags.forEach((m) => {
      const c = Math.cos(m.ang);
      const s = Math.sin(m.ang);
      out.push([m.x + c * d, m.y + s * d, 1]);
      out.push([m.x - c * d, m.y - s * d, -1]);
    });
    return out;
  }

  function inside(m: BarMagnet, x: number, y: number, pad: number) {
    const c = Math.cos(m.ang);
    const s = Math.sin(m.ang);
    const dx = x - m.x;
    const dy = y - m.y;
    const lx = dx * c + dy * s;
    const ly = -dx * s + dy * c;
    return Math.abs(lx) < L / 2 + pad && Math.abs(ly) < T / 2 + pad;
  }

  function computeField() {
    const Q = charges();
    const soft = T * 0.32 * (T * 0.32);
    const norm = L * 0.5 * (L * 0.5);
    const one = (f: Filing) => {
      let bx = 0;
      let by = 0;
      for (let k = 0; k < Q.length; k++) {
        const dx = f.x - Q[k][0];
        const dy = f.y - Q[k][1];
        const r2 = dx * dx + dy * dy + soft;
        const inv = Q[k][2] / (r2 * Math.sqrt(r2));
        bx += dx * inv;
        by += dy * inv;
      }
      f.tg = Math.atan2(by, bx);
      const m = Math.hypot(bx, by) * norm;
      f.s = kitClamp((Math.log10(m + 1e-9) + 2.3) / 2.5, 0, 1);
    };
    for (const f of filings) {
      f.hide = inside(mags[0], f.x, f.y, 3) || inside(mags[1], f.x, f.y, 3);
      if (!f.hide) one(f);
    }
    for (const f of tufts) {
      const m = mags[f.mi];
      const c = Math.cos(m.ang);
      const s = Math.sin(m.ang);
      f.x = m.x + f.lx * c - f.ly * s;
      f.y = m.y + f.lx * s + f.ly * c;
      f.hide = inside(mags[1 - f.mi], f.x, f.y, 2);
      if (!f.hide) one(f);
    }
  }

  function hit(x: number, y: number): BarMagnet | null {
    for (let i = mags.length - 1; i >= 0; i--) if (inside(mags[i], x, y, 8)) return mags[i];
    return null;
  }

  const rel = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function startFlip(m: BarMagnet) {
    m.flip = { from: m.ang, to: m.ang + Math.PI, t0: clock };
  }

  kit.on<PointerEvent>(stage, "pointerdown", (e) => {
    const p = rel(e);
    const m = hit(p.x, p.y);
    if (!m) return;
    e.preventDefault();
    const now = performance.now();
    if (lastTap.m === m && now - lastTap.t < 330 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 24) {
      startFlip(m);
      lastTap = { m: null, t: 0, x: 0, y: 0 };
    } else {
      lastTap = { m, t: now, x: p.x, y: p.y };
    }
    drag = { m, ox: p.x - m.x, oy: p.y - m.y };
    m.liftT = 1;
    const i = mags.indexOf(m);
    mags.splice(i, 1);
    mags.push(m);
    if (i === 0) tufts.forEach((f) => (f.mi = 1 - f.mi));
    stage.style.cursor = "grabbing";
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // capture isn't available for this pointer
    }
  });
  kit.on<PointerEvent>(stage, "pointermove", (e) => {
    const p = rel(e);
    if (drag) {
      const m = drag.m;
      m.x = kitClamp(p.x - drag.ox, 12, W - 12);
      m.y = kitClamp(p.y - drag.oy, 12, H - 12);
      fieldDirty = true;
    } else {
      stage.style.cursor = hit(p.x, p.y) ? "grab" : "default";
    }
  });
  const up = (e: PointerEvent) => {
    if (!drag) return;
    drag.m.liftT = 0;
    drag = null;
    const p = rel(e);
    stage.style.cursor = hit(p.x, p.y) ? "grab" : "default";
  };
  kit.on(stage, "pointerup", up);
  kit.on(stage, "pointercancel", up);
  kit.cleanup(() => (stage.style.cursor = ""));

  function rr(x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawMagnet(m: BarMagnet) {
    const dpr = view.dpr;
    const r = T * 0.17;
    ctx.save();
    ctx.translate(m.x, m.y - m.lift * 3);
    ctx.rotate(m.ang);
    ctx.save();
    ctx.shadowColor = `rgba(${shade},${0.32 + 0.12 * m.lift})`;
    ctx.shadowBlur = (8 + 18 * m.lift) * dpr;
    ctx.shadowOffsetY = (4 + 10 * m.lift) * dpr;
    rr(-L / 2, -T / 2, L, T, r);
    ctx.fillStyle = "#555";
    ctx.fill();
    ctx.restore();

    ctx.save();
    rr(-L / 2, -T / 2, L, T, r);
    ctx.clip();
    const red = ctx.createLinearGradient(0, -T / 2, 0, T / 2);
    red.addColorStop(0, northTop);
    red.addColorStop(0.45, pal.north);
    red.addColorStop(1, northLow);
    ctx.fillStyle = red;
    ctx.fillRect(0, -T / 2, L / 2 + 1, T);
    const steel = ctx.createLinearGradient(0, -T / 2, 0, T / 2);
    steel.addColorStop(0, southTop);
    steel.addColorStop(0.45, pal.south);
    steel.addColorStop(1, southLow);
    ctx.fillStyle = steel;
    ctx.fillRect(-L / 2 - 1, -T / 2, L / 2 + 1, T);
    const spec = ctx.createLinearGradient(0, -T / 2, 0, T / 2);
    spec.addColorStop(0, "rgba(255,255,255,0)");
    spec.addColorStop(0.16, "rgba(255,255,255,0.55)");
    spec.addColorStop(0.32, "rgba(255,255,255,0)");
    spec.addColorStop(0.85, "rgba(0,0,0,0)");
    spec.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = spec;
    ctx.fillRect(-L / 2, -T / 2, L, T);
    // brushed streaks
    const rnd = kitRand(77);
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const y = -T / 2 + rnd() * T;
      const x0 = -L / 2 + rnd() * L * 0.6;
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + L * (0.2 + rnd() * 0.4), y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    ctx.fillRect(-0.75, -T / 2, 1.5, T);
    ctx.restore();

    rr(-L / 2, -T / 2, L, T, r);
    ctx.strokeStyle = "rgba(20,10,5,0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = `700 ${Math.round(T * 0.5)}px "Space Grotesk", Inter, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillText("N", L / 4, 1.2);
    ctx.fillText("S", -L / 4, 1.2);
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.fillText("N", L / 4, 0);
    ctx.fillText("S", -L / 4, 0);
    ctx.restore();
  }

  const colors: string[] = [];
  const widths: number[] = [];
  for (let b = 0; b < BUCKETS; b++) {
    const k = b / (BUCKETS - 1);
    // faint and a little lighter where the field is weak, dark and solid where it is strong
    colors.push(kitAlpha(kitShade(pal.filings, 0.117 * (1 - k)), 0.26 + 0.66 * k));
    widths.push(0.85 + 0.65 * k);
  }

  function draw(t: number) {
    ctx.clearRect(0, 0, W, H);
    if (bg) ctx.drawImage(bg, 0, 0, W, H);
    const wob = energy * 0.24;
    const all: Filing[] = filings.concat(tufts);
    ctx.lineCap = "round";
    for (let b = 0; b < BUCKETS; b++) {
      ctx.beginPath();
      for (let i = 0; i < all.length; i++) {
        const f = all[i];
        if (f.hide) continue;
        const fb = Math.min(BUCKETS - 1, Math.floor(f.s * BUCKETS));
        if (fb !== b) continue;
        const th = f.th + wob * Math.sin(t * 22 + f.ph) * (1 - f.s * 0.6);
        const hl = f.len * (0.72 + 0.62 * f.s) * 0.5;
        const cx = Math.cos(th) * hl;
        const cy = Math.sin(th) * hl;
        ctx.moveTo(f.x - cx, f.y - cy);
        ctx.lineTo(f.x + cx, f.y + cy);
      }
      ctx.strokeStyle = colors[b];
      ctx.lineWidth = widths[b];
      ctx.stroke();
    }
    mags.forEach(drawMagnet);
  }

  return {
    frame(t, dt) {
      clock = t;
      let moving = false;
      mags.forEach((m) => {
        const lt = kitSmooth(m.lift, m.liftT, 14, dt);
        if (Math.abs(lt - m.lift) > 0.0005) moving = true;
        m.lift = Math.abs(lt - m.liftT) < 0.002 ? m.liftT : lt;
        if (m.flip) {
          const k = kitClamp((t - m.flip.t0) / 0.6);
          const e = k < 1 ? 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2) : 1;
          m.ang = m.flip.from + (m.flip.to - m.flip.from) * e;
          if (k >= 1) {
            m.ang = ((m.flip.to % TAU) + TAU) % TAU;
            m.flip = null;
          }
          fieldDirty = true;
        }
      });
      if (fieldDirty) {
        computeField();
        fieldDirty = false;
        energy = Math.max(energy, 0.55);
        needDraw = true;
      }
      let maxD = 0;
      const step = (f: Filing) => {
        if (f.hide) return;
        let d = f.tg - f.th;
        d = d - Math.PI * Math.round(d / Math.PI);
        f.th += d * (1 - Math.exp(-f.rate * dt));
        const ad = Math.abs(d);
        if (ad > maxD) maxD = ad;
      };
      filings.forEach(step);
      tufts.forEach(step);
      energy *= Math.exp(-2.6 * dt);
      if (energy < 0.004) energy = 0;
      if (maxD > 0.002 || energy > 0 || moving) needDraw = true;
      if (needDraw) {
        draw(t);
        needDraw = false;
      }
    },
  };
}

export default IronFilings;
