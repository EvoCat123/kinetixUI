"use client";

/**
 * FridgePoetry — Word magnets on a fridge door that tilt as you drag them and nudge each other aside.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#magnet-board
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitClamp, kitHex, kitMount, kitRand, kitRgb, kitShade, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const fridgePoetryColors = {
  /** The fridge door's enamel. */
  door: "#d9e8e0",
  /** The magnets' card. */
  magnets: "#fffefa",
  /** The words printed on the magnets. */
  ink: "#151515",
};
export type FridgePoetryColors = typeof fridgePoetryColors;

export interface FridgePoetryProps {
  /**
   * The words on the magnets. Defaults to a scattered little poem ("the moon hums softly…").
   * Any other list is laid out in loose, slightly tilted rows across the door.
   */
  words?: string[];
  /** Change any of its colours; the rest keep their defaults (see fridgePoetryColors). */
  colors?: Partial<FridgePoetryColors>;
  className?: string;
  style?: CSSProperties;
}

export function FridgePoetry({ words, colors, className, style }: FridgePoetryProps) {
  const ref = useRef<HTMLDivElement>(null);
  const wordsKey = words?.join("\u0000");
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...fridgePoetryColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const list = wordsKey === undefined ? undefined : wordsKey.split("\u0000");
    const c = JSON.parse(palette) as FridgePoetryColors;
    return kitMount(el, (kit) => fridgePoetry(kit, list, c));
  }, [wordsKey, palette]);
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

const POETRY_BRUSHED =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='360'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.004 0.85' numOctaves='3' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.32  0 0 0 0 0.4  0 0 0 0 0.37  0 0 0 0.16 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`
  );
const POETRY_SPECKLE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='s'><feTurbulence type='fractalNoise' baseFrequency='1.4' numOctaves='1' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.3  0 0 0 0 0.36  0 0 0 0 0.34  0 0 0 0.07 0'/></filter><rect width='100%' height='100%' filter='url(#s)'/></svg>`
  );

const POETRY_CSS = `
.kx-fp-root{position:absolute;inset:0;overflow:hidden;
  background:radial-gradient(150% 110% at 12% -10%,var(--fp-hi) 0%,var(--fp-door) 46%,var(--fp-lo) 100%);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.7),inset 0 -40px 70px rgba(var(--fp-shadow),.13)}
.kx-fp-root::before{content:"";position:absolute;inset:0;pointer-events:none;
  background-image:url("${POETRY_BRUSHED}"),url("${POETRY_SPECKLE}");mix-blend-mode:multiply;opacity:.9}
.kx-fp-root::after{content:"";position:absolute;top:0;right:0;bottom:0;width:8px;pointer-events:none;
  background:linear-gradient(90deg,rgba(var(--fp-shadow),.05),rgba(var(--fp-shadow),.26));box-shadow:-1px 0 0 rgba(255,255,255,.55)}
.kx-fp-sheen{position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(104deg,transparent 18%,rgba(255,255,255,.34) 36%,rgba(255,255,255,.06) 47%,transparent 56%)}
.kx-fp-handle{position:absolute;right:22px;top:10%;bottom:10%;width:12px;border-radius:6px;pointer-events:none;
  background:linear-gradient(90deg,#727c83 0%,#dfe5e9 26%,#ffffff 40%,#b5bec4 62%,#6b747b 100%);
  box-shadow:-7px 5px 12px rgba(var(--fp-shadow),.24),inset 0 0 0 .5px rgba(0,0,0,.22)}
.kx-fp-handle i{position:absolute;left:-3px;right:-3px;height:18px;border-radius:3px;
  background:linear-gradient(90deg,#7e878e,#e3e8eb 45%,#8b949b);box-shadow:0 2px 4px rgba(var(--fp-shadow),.25)}
.kx-fp-handle i:first-child{top:-5px}
.kx-fp-handle i:last-child{bottom:-5px}
.kx-fp-tile{position:absolute;left:0;top:0;padding:3px 8px 5px;border-radius:1.5px;white-space:nowrap;
  font-family:Fraunces,Georgia,"Times New Roman",serif;font-weight:500;line-height:1.15;color:var(--fp-ink);
  font-variation-settings:"opsz" 30;letter-spacing:.005em;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;
  will-change:transform;transform-origin:50% 50%}
.kx-fp-tile.is-held{cursor:grabbing}
.kx-fp-root.is-loading .kx-fp-tile{visibility:hidden}
`;

/** The sheet's poem: each word with where it sits on the door (0..1 across and down) and its tilt in degrees. */
const POEM: ReadonlyArray<readonly [string, number, number, number]> = [
  ["the", 0.15, 0.47, -2],
  ["moon", 0.28, 0.455, 1.5],
  ["hums", 0.42, 0.478, -1],
  ["softly", 0.57, 0.46, 2],
  ["over", 0.08, 0.14, 3],
  ["our", 0.25, 0.1, -4],
  ["kitchen", 0.45, 0.15, 2],
  ["light", 0.74, 0.11, -2.5],
  ["and", 0.9, 0.3, 4],
  ["dream", 0.37, 0.3, -3],
  ["of", 0.15, 0.3, 5],
  ["i", 0.62, 0.3, -6],
  ["honey", 0.8, 0.5, -3],
  ["slow", 0.1, 0.66, 4],
  ["electric", 0.35, 0.69, -2],
  ["you", 0.6, 0.65, 3],
  ["s", 0.71, 0.6, -5],
  ["ing", 0.85, 0.69, 2.5],
  ["wild", 0.09, 0.86, -3],
  ["blue", 0.28, 0.88, 2],
  ["morning", 0.5, 0.85, -1.5],
  ["like", 0.71, 0.87, 4],
  ["we", 0.9, 0.84, -4],
];

interface PoetryTile {
  el: HTMLDivElement;
  text: string;
  /** Home, as a fraction of the door. */
  fx: number;
  fy: number;
  /** Resting tilt, degrees. */
  a0: number;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  rv: number;
  lift: number;
  held: boolean;
  vx: number;
  tx: number;
  ty: number;
  gx: number;
  gy: number;
  key: string;
}

/**
 * Calls `done` once `spec` (a CSS font shorthand) is loaded, or after `maxMs` if it doesn't arrive.
 * Keeps asking while the stylesheet that declares the font is still on its way.
 */
function poetryWaitForFont(kit: Kit, spec: string, maxMs: number, done: () => void) {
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

function fridgePoetry(kit: Kit, words: string[] | undefined, c: FridgePoetryColors): KitApi {
  const stage = kit.stage;
  kit.css("fridge-poetry", POETRY_CSS);
  // The magnets' typeface, loaded by the component itself.
  kit.css(
    "fridge-poetry-font",
    "@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500&display=swap');"
  );
  const root = kit.el("div", "kx-fp-root is-loading");
  root.innerHTML = '<div class="kx-fp-sheen"></div><div class="kx-fp-handle"><i></i><i></i></div>';
  // The door's colours go on the door itself (the stylesheet is shared by every fridge on the page):
  // a little lighter and darker for its sheen, and a deep shade of it for the shadows cast on it.
  const lift = (n: number) => {
    const [r, g, b] = kitRgb(c.door);
    return kitHex(r + n, g + n, b + n);
  };
  const shadow = kitRgb(kitShade(c.door, -0.8)).join(",");
  root.style.setProperty("--fp-hi", lift(18));
  root.style.setProperty("--fp-door", c.door);
  root.style.setProperty("--fp-lo", lift(-18));
  root.style.setProperty("--fp-shadow", shadow);
  root.style.setProperty("--fp-ink", c.ink);
  const card = kitRgb(c.magnets);

  const poem = POEM.map((p) => p[0]);
  const list = (words ?? poem).filter((w) => w.trim() !== "");
  // A list other than the poem gets its homes from flowRows() once the tiles are measured.
  const custom = list.join("\u0000") !== poem.join("\u0000");
  const tilt = kitRand(97);

  let W = 1;
  let H = 1;
  let z = 1;
  let touched = false;
  const bounds = () => ({ l: 10, r: W - 50, t: 10, b: H - 10 });

  const rel = (e: PointerEvent) => {
    const r = root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const tiles: PoetryTile[] = list.map((text, i) => {
    const el = document.createElement("div");
    el.className = "kx-fp-tile";
    el.textContent = text;
    // each magnet a shade different, and a touch darker and warmer at the bottom
    const d = ((i * 37) % 7) - 2;
    const [r, g, b] = card;
    el.style.background = `linear-gradient(180deg,${kitHex(r + d, g + d, b + d)},${kitHex(r * 0.973 + d, g * 0.961 + d, b * 0.937 + d)})`;
    root.appendChild(el);
    const spot = custom ? null : POEM[i];
    const a0 = spot ? spot[3] : Math.round((tilt() * 2 - 1) * 10) / 2;
    const t: PoetryTile = {
      el,
      text,
      fx: spot ? spot[1] : 0.5,
      fy: spot ? spot[2] : 0.5,
      a0,
      x: 0,
      y: 0,
      w: 40,
      h: 26,
      r: a0,
      rv: 0,
      lift: 0,
      held: false,
      vx: 0,
      tx: 0,
      ty: 0,
      gx: 0,
      gy: 0,
      key: "",
    };
    kit.on<PointerEvent>(el, "pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const p = rel(e);
      t.held = true;
      touched = true;
      t.gx = p.x - t.x;
      t.gy = p.y - t.y;
      t.tx = t.x;
      t.ty = t.y;
      el.style.zIndex = String(++z);
      el.classList.add("is-held");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // capture isn't available for this pointer
      }
    });
    kit.on<PointerEvent>(el, "pointermove", (e) => {
      if (!t.held) return;
      const p = rel(e);
      t.tx = p.x - t.gx;
      t.ty = p.y - t.gy;
    });
    const up = () => {
      t.held = false;
      el.classList.remove("is-held");
    };
    kit.on(el, "pointerup", up);
    kit.on(el, "pointercancel", up);
    return t;
  });

  function measure() {
    const fsz = W < 480 ? 14.5 : 16.5;
    tiles.forEach((t) => {
      t.el.style.fontSize = fsz + "px";
      t.w = t.el.offsetWidth;
      t.h = t.el.offsetHeight;
    });
  }

  /* For a list of your own: loose rows across the door, spread top to bottom, each word nudged a little. */
  function flowRows() {
    const B = bounds();
    const bw = Math.max(1, B.r - B.l);
    const gap = 18;
    const rows: PoetryTile[][] = [];
    let row: PoetryTile[] = [];
    let used = 0;
    tiles.forEach((t) => {
      const need = t.w + (row.length ? gap : 0);
      if (row.length && used + need > bw * 0.94) {
        rows.push(row);
        row = [];
        used = 0;
      }
      used += t.w + (row.length ? gap : 0);
      row.push(t);
    });
    if (row.length) rows.push(row);
    const rnd = kitRand(31);
    rows.forEach((rw, ri) => {
      const total = rw.reduce((s, t) => s + t.w, 0);
      const spare = Math.max(0, bw - total) / (rw.length + 1);
      const fy = (ri + 0.5) / rows.length;
      let x = 0;
      rw.forEach((t) => {
        x += spare;
        const jx = (rnd() - 0.5) * spare * 0.7;
        const jy = ((rnd() - 0.5) * 0.45) / rows.length;
        t.fx = (x + t.w / 2 + jx) / bw;
        t.fy = fy + jy;
        x += t.w;
      });
    });
  }

  function homeOf(t: PoetryTile) {
    const B = bounds();
    return {
      x: kitClamp(B.l + t.fx * (B.r - B.l), B.l + t.w / 2, B.r - t.w / 2),
      y: kitClamp(B.t + t.fy * (B.b - B.t), B.t + t.h / 2, B.b - t.h / 2),
    };
  }

  /* Push overlapping tiles apart. k = how much of the overlap to fix this pass. */
  function separate(k: number, kick: boolean) {
    const gap = 4;
    for (let i = 0; i < tiles.length; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        const A = tiles[i];
        const Bt = tiles[j];
        const dx = Bt.x - A.x;
        const dy = Bt.y - A.y;
        const ox = (A.w + Bt.w) / 2 + gap - Math.abs(dx);
        const oy = (A.h + Bt.h) / 2 + gap - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        let px = 0;
        let py = 0;
        if (ox < oy) px = ox * (dx >= 0 ? 1 : -1);
        else py = oy * (dy >= 0 ? 1 : -1);
        if (A.held && Bt.held) continue;
        if (A.held) {
          Bt.x += px * k;
          Bt.y += py * k;
          if (kick) Bt.rv += (px - py) * 3;
        } else if (Bt.held) {
          A.x -= px * k;
          A.y -= py * k;
          if (kick) A.rv -= (px - py) * 3;
        } else {
          A.x -= px * k * 0.5;
          A.y -= py * k * 0.5;
          Bt.x += px * k * 0.5;
          Bt.y += py * k * 0.5;
        }
      }
    }
  }

  function clampAll() {
    const B = bounds();
    tiles.forEach((t) => {
      t.x = kitClamp(t.x, B.l + t.w / 2, B.r - t.w / 2);
      t.y = kitClamp(t.y, B.t + t.h / 2, B.b - t.h / 2);
    });
  }

  function placeHome() {
    if (custom) flowRows();
    tiles.forEach((t) => {
      const h = homeOf(t);
      t.x = h.x;
      t.y = h.y;
    });
    for (let i = 0; i < 60; i++) {
      separate(0.5, false);
      clampAll();
    }
  }

  function apply(t: PoetryTile) {
    const key = `${t.x.toFixed(1)}|${t.y.toFixed(1)}|${t.r.toFixed(2)}|${t.lift.toFixed(3)}`;
    if (key === t.key) return;
    t.key = key;
    const s = 1 + 0.06 * t.lift;
    t.el.style.transform = `translate3d(${(t.x - t.w / 2).toFixed(2)}px,${(t.y - t.h / 2).toFixed(2)}px,0) rotate(${t.r.toFixed(
      2
    )}deg) scale(${s.toFixed(4)})`;
    const L = t.lift;
    t.el.style.boxShadow = `0 1px 0 rgba(0,0,0,.07),0 ${(1 + 10 * L).toFixed(1)}px ${(2 + 16 * L).toFixed(
      1
    )}px rgba(${shadow},${(0.24 + 0.06 * L).toFixed(3)}),0 ${(3 + 14 * L).toFixed(1)}px ${(6 + 22 * L).toFixed(
      1
    )}px rgba(${shadow},${(0.08 + 0.1 * L).toFixed(3)})`;
  }

  const applyAll = () =>
    tiles.forEach((t) => {
      t.key = "";
      apply(t);
    });

  let first = true;
  const ro = new ResizeObserver(() => {
    const r = stage.getBoundingClientRect();
    const oldW = W;
    const oldH = H;
    W = Math.max(1, r.width);
    H = Math.max(1, r.height);
    measure();
    if (first) {
      first = false;
      placeHome();
    } else {
      tiles.forEach((t) => {
        t.x *= W / oldW;
        t.y *= H / oldH;
      });
      clampAll();
    }
    applyAll();
  });
  ro.observe(stage);
  kit.cleanup(() => ro.disconnect());

  /* Once the real typeface is in, size the tiles to it; until anyone has moved one, lay them out again too. */
  const refit = () => {
    if (first) return;
    measure();
    if (!touched) placeHome();
    else clampAll();
    applyAll();
  };
  poetryWaitForFont(kit, '500 16px "Fraunces"', 1500, () => {
    refit();
    root.classList.remove("is-loading");
  });
  // If the font turns up after the wait gave up, fit to it then.
  if (typeof document !== "undefined" && document.fonts) kit.on(document.fonts, "loadingdone", refit);

  return {
    frame(_t, dt) {
      if (!dt) return;
      const follow = 1 - Math.exp(-30 * dt);
      let anyHeld = false;
      tiles.forEach((T) => {
        if (T.held) {
          anyHeld = true;
          const nx = T.x + (T.tx - T.x) * follow;
          const ny = T.y + (T.ty - T.y) * follow;
          T.vx = kitSmooth(T.vx, (nx - T.x) / dt, 14, dt);
          T.x = nx;
          T.y = ny;
          T.lift = kitSmooth(T.lift, 1, 18, dt);
        } else {
          T.vx = kitSmooth(T.vx, 0, 10, dt);
          T.lift = kitSmooth(T.lift, 0, 12, dt);
          if (T.lift < 0.001) T.lift = 0;
        }
        const target = T.held ? T.a0 + kitClamp(T.vx * 0.028, -20, 20) : T.a0;
        T.rv += ((target - T.r) * 190 - T.rv * 13) * dt;
        T.r += T.rv * dt;
        if (!T.held && Math.abs(T.r - T.a0) < 0.01 && Math.abs(T.rv) < 0.05) {
          T.r = T.a0;
          T.rv = 0;
        }
      });
      for (let i = 0; i < 3; i++) separate(anyHeld ? 0.3 : 0.2, anyHeld);
      clampAll();
      tiles.forEach(apply);
    },
  };
}

export default FridgePoetry;
