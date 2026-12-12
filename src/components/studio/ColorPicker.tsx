"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Check, Copy, Pipette } from "lucide-react";
import { hexToRgb, normalizeHex, parseColor, rgbToHex, type Rgb } from "@/lib/color";
import { copyText } from "@/lib/copyText";

/** The colour bar, left to right: white, the rainbow, black. Wherever the pointer lands is the colour. */
const STOPS: Rgb[] = [
  [255, 255, 255],
  [255, 0, 0],
  [255, 255, 0],
  [0, 255, 0],
  [0, 255, 255],
  [0, 0, 255],
  [255, 0, 255],
  [0, 0, 0],
];

/** The thumb's centre stays this far inside each end of the bar, so it never hangs off it. */
const INSET = 14;
const barAt = (frac: number) => `calc(${INSET}px + (100% - ${INSET * 2}px) * ${frac})`;
const BAR_GRADIENT = `linear-gradient(to right, ${STOPS.map(
  (c, i) => `${rgbToHex(c)} ${barAt(Number((i / (STOPS.length - 1)).toFixed(5)))}`,
).join(", ")})`;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** The colour at a point along the bar, 0 to 1. */
function colorAt(frac: number): string {
  const pos = clamp01(frac) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(pos));
  const t = pos - i;
  const [a, b] = [STOPS[i], STOPS[i + 1]];
  return rgbToHex([0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as Rgb);
}

/** Where on the bar a colour sits, or the nearest colour to it the bar has. */
function fracOf(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i <= 700; i++) {
    const [cr, cg, cb] = hexToRgb(colorAt(i / 700));
    const d = (cr - r) ** 2 + (cg - g) ** 2 + (cb - b) ** 2;
    if (d < bestDist) [best, bestDist] = [i / 700, d];
  }
  return best;
}

const BOX = "rounded-xl bg-[#1d1c22] transition-colors hover:bg-[#26252c]";

type EyeDropperCtor = new () => { open(): Promise<{ sRGBHex: string }> };

interface ColorPickerProps {
  /** Name of the colour being changed, for screen readers. */
  label: string;
  value: string;
  onChange: (hex: string) => void;
  className?: string;
  /** Kept for callers that lay it out wide; the picker is one row either way. */
  wide?: boolean;
}

/**
 * A colour bar (white, the rainbow, black): click or drag on it and that colour is picked. A hex field beside it
 * takes any custom colour, plus an eyedropper where the browser has one. Every change is reported as "#rrggbb".
 */
export function ColorPicker({ label, value, onChange, className = "" }: ColorPickerProps) {
  const hex = normalizeHex(value) ?? "#000000";
  // Where the thumb sits: where it was last put, while the colour is still the one put there.
  const [placed, setPlaced] = useState<{ hex: string; frac: number } | null>(null);
  const frac = placed?.hex === hex ? placed.frac : fracOf(hex);

  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canPick, setCanPick] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bar = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    setCanPick("EyeDropper" in window);
    return () => clearTimeout(copyTimer.current);
  }, []);

  const pickAt = (f: number) => {
    const next = colorAt(f);
    setPlaced({ hex: next, frac: clamp01(f) });
    onChange(next);
  };
  const pickFromPointer = (x: number) => {
    const r = bar.current?.getBoundingClientRect();
    if (!r || r.width <= INSET * 2) return;
    pickAt((x - r.left - INSET) / (r.width - INSET * 2));
  };

  const onBarKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.05 : 0.005;
    const moves: Record<string, number> = {
      ArrowLeft: frac - step,
      ArrowDown: frac - step,
      ArrowRight: frac + step,
      ArrowUp: frac + step,
      Home: 0,
      End: 1,
    };
    if (moves[e.key] === undefined) return;
    e.preventDefault();
    pickAt(moves[e.key]);
  };

  const applyHex = (raw: string) => {
    const next = normalizeHex(raw);
    if (next) onChange(next);
  };

  const pickFromScreen = async () => {
    const Dropper = (window as Window & { EyeDropper?: EyeDropperCtor }).EyeDropper;
    if (!Dropper) return;
    try {
      const { sRGBHex } = await new Dropper().open();
      const picked = parseColor(sRGBHex);
      if (picked) applyHex(picked);
    } catch {
      // Closed with Escape: nothing picked.
    }
  };

  const onType = (text: string) => {
    setDraft(text);
    // Waits for all six digits, so "#abc" on the way to "#abcdef" doesn't flash a different colour.
    if (/^#?[0-9a-f]{6}$/i.test(text.trim())) applyHex(text);
  };

  const finishTyping = () => {
    if (draft !== null) applyHex(draft);
    setDraft(null);
  };

  const copy = async () => {
    if (!(await copyText(hex))) return;
    clearTimeout(copyTimer.current);
    setCopied(true);
    copyTimer.current = setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className={className}>
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label={`${label}: colour`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(frac * 100)}
        aria-valuetext={hex}
        onKeyDown={onBarKey}
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
          if (e.button !== 0) return;
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          pickFromPointer(e.clientX);
        }}
        onPointerMove={(e) => dragging.current && pickFromPointer(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        className="relative h-10 cursor-pointer touch-pan-y select-none rounded-xl outline-none ring-1 ring-inset ring-white/10 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#18141d]"
        style={{ background: BAR_GRADIENT }}
      >
        <span
          className="pointer-events-none absolute top-1/2 h-[30px] w-[30px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.3),0_2px_8px_rgba(0,0,0,0.45)]"
          style={{ left: barAt(frac), backgroundColor: hex }}
        />
      </div>

      {/* Custom colour: type any hex */}
      <div className="mt-3 flex items-center gap-2">
        <span
          className="h-10 w-10 shrink-0 rounded-xl ring-1 ring-inset ring-white/15"
          style={{ backgroundColor: hex }}
          aria-hidden
        />
        <input
          type="text"
          value={draft ?? hex}
          onChange={(e) => onType(e.target.value)}
          onBlur={finishTyping}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            else if (e.key === "Escape") setDraft(null);
          }}
          spellCheck={false}
          autoComplete="off"
          aria-label={`${label}: custom hex colour`}
          className="h-10 min-w-0 flex-1 rounded-xl bg-[#1d1c22] px-3 text-center font-mono text-[14px] text-white outline-none transition-[box-shadow,background-color] hover:bg-[#222127] focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)]"
        />
        {canPick && (
          <button
            type="button"
            onClick={pickFromScreen}
            aria-label="Pick a colour from the screen"
            title="Pick a colour from the screen"
            className={`${BOX} flex h-10 w-10 shrink-0 items-center justify-center text-zinc-300 hover:text-white active:scale-95`}
          >
            <Pipette className="h-[18px] w-[18px]" />
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy hex value"}
          title={copied ? "Copied" : "Copy"}
          className={`${BOX} flex h-10 w-10 shrink-0 items-center justify-center text-zinc-300 hover:text-white active:scale-95`}
        >
          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
