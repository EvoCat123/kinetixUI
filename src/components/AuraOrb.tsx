import type { CSSProperties } from "react";

/**
 * A glowing bubble that fills its (square) parent: a clear middle, a bright rim, a highlight, and a soft aura
 * that breathes past its edge. `color` is any CSS colour, a variable like var(--b1) included, so it eases with the
 * scene. Put it under `mix-blend-mode: screen` and overlapping bubbles add their light together.
 * `soft` is for the small specks: no rim, more aura. `delay` (seconds, usually negative) staggers the drift.
 */
export function AuraOrb({ color, delay = 0, soft = false }: { color: string; delay?: number; soft?: boolean }) {
  const c = (pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;
  const timing = { animationDelay: `${delay}s` } as CSSProperties;

  return (
    <span aria-hidden className="kx-float pointer-events-none absolute inset-0 block aspect-square" style={timing}>
      {/* The aura: wider than the bubble, so neighbours wash into each other. */}
      <span
        className="kx-breathe absolute -inset-[28%] rounded-full transition-opacity duration-500 group-hover:!opacity-100"
        style={{
          ...timing,
          background: `radial-gradient(closest-side, ${c(soft ? 70 : 42)}, ${c(soft ? 22 : 14)} 55%, transparent)`,
        }}
      />
      {!soft && (
        <span
          className="absolute inset-0 rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035]"
          style={{
            background: [
              // A highlight up and to the left, as if lit from above.
              "radial-gradient(ellipse 26% 16% at 33% 20%, rgba(255,255,255,0.34), transparent)",
              // The body: nearly clear in the middle, thick with colour at the rim.
              `radial-gradient(closest-side, ${c(6)}, ${c(14)} 62%, ${c(42)} 88%, ${c(78)} 98%, transparent 100%)`,
            ].join(","),
            boxShadow: `inset 0 0 0 1px ${c(70)}, inset 0 -18px 50px ${c(30)}, 0 0 60px ${c(35)}`,
          }}
        />
      )}
      {soft && (
        <span
          className="absolute inset-[18%] rounded-full"
          style={{ background: `radial-gradient(closest-side, rgba(255,255,255,0.5), ${c(85)} 45%, transparent)` }}
        />
      )}
    </span>
  );
}
