"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { onSnowChange, readSnowOn } from "@/lib/winter";

/** True while the snow is switched on. False on the server, so the first paint never has a canvas to undo. */
export function useSnowOn(): boolean {
  return useSyncExternalStore(onSnowChange, readSnowOn, () => false);
}

interface Flake {
  x: number;
  y: number;
  /** 0 far … 1 near: nearer flakes are bigger, brighter and fall faster. */
  z: number;
  r: number;
  vy: number;
  phase: number;
  sway: number;
}

/** A soft round flake, drawn once and stamped for every flake so each frame stays cheap. */
function makeFlakeSprite(): HTMLCanvasElement {
  const size = 64;
  const sprite = document.createElement("canvas");
  sprite.width = size;
  sprite.height = size;
  const g = sprite.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(246,248,255,0.95)");
    grad.addColorStop(0.6, "rgba(230,236,255,0.35)");
    grad.addColorStop(1, "rgba(230,236,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return sprite;
}

/** Snow falling over the homepage. Draws nothing for visitors who ask for reduced motion. */
function Snowfall() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const sprite = makeFlakeSprite();
    let flakes: Flake[] = [];
    let w = 0;
    let h = 0;
    const make = (y: number): Flake => {
      // Most flakes are small and far; a few big soft ones drift close to the screen.
      const z = Math.pow(Math.random(), 1.6);
      return {
        x: Math.random() * (w + 80) - 40,
        y,
        z,
        r: 1.6 + z * 5.4,
        vy: 26 + z * 70,
        phase: Math.random() * Math.PI * 2,
        sway: 10 + Math.random() * 26,
      };
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(220, Math.max(70, (w * h) / 7500)));
      flakes = Array.from({ length: count }, () => make(Math.random() * h));
    };
    resize();
    window.addEventListener("resize", resize);

    // Full snow over the hero; thinner over the sections under it, so it never fights the words there.
    const onScroll = () => {
      const k = Math.min(1, Math.max(0, (window.scrollY - h * 0.35) / (h * 0.5)));
      canvas.style.opacity = String(1 - k * 0.6);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    let raf = 0;
    let last = performance.now();
    let t = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      // A light breeze that slowly comes and goes, pushing near flakes more than far ones.
      const wind = Math.sin(t * 0.23) * 14 + Math.sin(t * 0.61) * 6;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.x += wind * (0.4 + f.z) * dt;
        f.phase += dt * (0.6 + f.z);
        if (f.y > h + 10) Object.assign(f, make(-10));
        if (f.x < -50) f.x += w + 100;
        else if (f.x > w + 50) f.x -= w + 100;
        const d = f.r * 2;
        ctx.globalAlpha = 0.45 + f.z * 0.5;
        ctx.drawImage(sprite, f.x + Math.sin(f.phase) * f.sway - f.r, f.y - f.r, d, d);
      }
      raf = requestAnimationFrame(tick);
    };
    // A hidden tab stops drawing; it picks up where it was when it comes back.
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full" />;
}

const SPARKS = [
  [30, 52, 1.6, 0],
  [84, 66, 1.3, 0.7],
  [150, 84, 1.5, 1.4],
  [58, 30, 1.2, 1.9],
  [210, 104, 1.2, 1.1],
  [16, 96, 1.4, 2.2],
] as const;

/** A drift of snow piled into a bottom corner of the window. The right one is the left one mirrored. */
function SnowPile({ side }: { side: "left" | "right" }) {
  const id = `kx-drift-${side}`;
  return (
    <svg
      viewBox="0 0 380 130"
      aria-hidden="true"
      className={`kx-drift pointer-events-none fixed bottom-0 z-40 h-auto w-[clamp(180px,24vw,380px)] ${
        side === "left" ? "left-0" : "right-0 -scale-x-100"
      }`}
    >
      <defs>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbfcff" />
          <stop offset="0.55" stopColor="#e6e9f3" />
          <stop offset="1" stopColor="#c3c6d6" />
        </linearGradient>
        <linearGradient id={`${id}-back`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d6d9e6" />
          <stop offset="1" stopColor="#9a9db3" />
        </linearGradient>
        <radialGradient id={`${id}-shade`} cx="0.15" cy="1" r="0.9">
          <stop offset="0" stopColor="#a9a7c0" stopOpacity="0.5" />
          <stop offset="1" stopColor="#a9a7c0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path
        d="M0 18 C 30 10, 62 22, 92 30 C 130 40, 150 52, 186 66 C 222 80, 262 96, 300 108 C 330 118, 356 124, 380 130 L 0 130 Z"
        fill={`url(#${id}-back)`}
      />
      <path
        d="M0 44 C 22 34, 48 36, 70 46 C 92 56, 104 52, 126 60 C 160 72, 178 86, 214 96 C 250 106, 290 116, 340 124 L 380 130 L 0 130 Z"
        fill={`url(#${id}-front)`}
      />
      <path
        d="M0 44 C 22 34, 48 36, 70 46 C 92 56, 104 52, 126 60 C 160 72, 178 86, 214 96 C 250 106, 290 116, 340 124"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.9"
        strokeWidth="1.6"
      />
      <path
        d="M0 18 C 30 10, 62 22, 92 30 C 130 40, 150 52, 186 66"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.5"
        strokeWidth="1.2"
      />
      <rect x="0" y="40" width="380" height="90" fill={`url(#${id}-shade)`} />
      <ellipse cx="38" cy="40" rx="20" ry="7" fill="#fbfcff" />
      <ellipse cx="112" cy="57" rx="14" ry="5" fill="#f5f6fb" />
      {SPARKS.map(([cx, cy, r, delay]) => (
        <circle key={`${cx}-${cy}`} className="kx-spark" cx={cx} cy={cy} r={r} fill="#fff" style={{ animationDelay: `${delay}s` }} />
      ))}
    </svg>
  );
}

/** The homepage's winter look: snow falling over everything and piled in both bottom corners. */
export function WinterLayer() {
  const on = useSnowOn();
  if (!on) return null;
  return (
    <>
      <Snowfall />
      <SnowPile side="left" />
      <SnowPile side="right" />
    </>
  );
}
