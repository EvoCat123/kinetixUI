"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Check, Copy, Pipette } from "lucide-react";
import {
  formatColor,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  parseColor,
  type ColorFormat,
  type Hsv,
} from "@/lib/color";
import { copyText } from "@/lib/copyText";

/** Quick picks under the picker. */
const SWATCHES = [
  "#9f5af0",
  "#7c3aed",
  "#6366f1",
  "#4b86ef",
  "#4fb3d0",
  "#52b788",
  "#95c83f",
  "#e3b53c",
  "#e87d35",
  "#e05252",
  "#dd5aa0",
  "#e14f66",
  "#ffffff",
  "#9aa6b8",
  "#000000",
];

const FORMATS: ColorFormat[] = ["hex", "rgb", "hsl"];
const FORMAT_NAME: Record<ColorFormat, string> = { hex: "Hex", rgb: "RGB", hsl: "HSL" };
const FORMAT_HINT: Record<ColorFormat, string> = {
  hex: "Hex",
  rgb: "Red, green, blue",
  hsl: "Hue, saturation, lightness",
};

/** The hue thumb's centre stays this far inside each end of the bar, so the thumb never hangs off it. */
const HUE_INSET = 11;
const hueAt = (frac: number) => `calc(${HUE_INSET}px + (100% - ${HUE_INSET * 2}px) * ${frac})`;
const HUE_GRADIENT = `linear-gradient(to right, ${["#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff", "#ff0000"]
  .map((c, i) => `${c} ${hueAt(Number((i / 6).toFixed(5)))}`)
  .join(", ")})`;

const THUMB =
  "pointer-events-none absolute h-[22px] w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_2px_8px_rgba(0,0,0,0.45)]";
const BOX = "rounded-xl bg-[#1d1c22] transition-colors hover:bg-[#26252c]";

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Greys have no hue of their own: keep the one the picker was on, so the hue bar doesn't jump to red. */
function hsvFor(hex: string, keepHue: number): Hsv {
  const hsv = hexToHsv(hex);
  return hsv.s === 0 || hsv.v === 0 ? { ...hsv, h: keepHue } : hsv;
}

type EyeDropperCtor = new () => { open(): Promise<{ sRGBHex: string }> };

/** Press and drag: reports every point until the pointer lifts, even outside the element. */
function useDrag(onPoint: (x: number, y: number) => void) {
  const active = useRef(false);
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      active.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      onPoint(e.clientX, e.clientY);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (active.current) onPoint(e.clientX, e.clientY);
    },
    onPointerUp: () => (active.current = false),
    onPointerCancel: () => (active.current = false),
  };
}

interface ColorPickerProps {
  /** Name of the colour being changed, for screen readers. */
  label: string;
  value: string;
  onChange: (hex: string) => void;
  className?: string;
  /** Square on the left, the rest beside it, for a wide space. Stacked otherwise. */
  wide?: boolean;
}

/**
 * A full colour picker: saturation and brightness square, hue bar, eyedropper (where the browser has one), a text
 * field that reads and writes Hex, RGB or HSL, and quick swatches. Every change is reported as "#rrggbb".
 */
export function ColorPicker({ label, value, onChange, className = "", wide = false }: ColorPickerProps) {
  const valueHex = normalizeHex(value) ?? "#000000";
  const [state, setState] = useState(() => ({ hex: valueHex, hsv: hexToHsv(valueHex) }));
  // A colour from outside (a preset, another colour slot): follow it.
  if (state.hex !== valueHex) setState({ hex: valueHex, hsv: hsvFor(valueHex, state.hsv.h) });
  const { hex, hsv } = state;

  // Several pointer events can land between renders; each builds on the last one, not on a stale render.
  const latest = useRef(state);
  latest.current = state;

  const [format, setFormat] = useState<ColorFormat>("hex");
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [canPick, setCanPick] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const area = useRef<HTMLDivElement | null>(null);
  const hueBar = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCanPick("EyeDropper" in window);
    return () => clearTimeout(copyTimer.current);
  }, []);

  const apply = (next: { hex: string; hsv: Hsv }) => {
    latest.current = next;
    setState(next);
    onChange(next.hex);
  };
  const applyHsv = (next: Hsv) => apply({ hex: hsvToHex(next), hsv: next });
  const applyHex = (raw: string) => {
    const next = normalizeHex(raw);
    if (next) apply({ hex: next, hsv: hsvFor(next, latest.current.hsv.h) });
  };

  const areaDrag = useDrag((x, y) => {
    const r = area.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || r.height <= 0) return;
    applyHsv({ h: latest.current.hsv.h, s: clamp01((x - r.left) / r.width), v: 1 - clamp01((y - r.top) / r.height) });
  });
  const hueDrag = useDrag((x) => {
    const r = hueBar.current?.getBoundingClientRect();
    if (!r || r.width <= HUE_INSET * 2) return;
    applyHsv({ ...latest.current.hsv, h: clamp01((x - r.left - HUE_INSET) / (r.width - HUE_INSET * 2)) * 360 });
  });

  const onAreaKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const { h, s, v } = latest.current.hsv;
    const moves: Record<string, Hsv> = {
      ArrowLeft: { h, s: clamp01(s - step), v },
      ArrowRight: { h, s: clamp01(s + step), v },
      ArrowUp: { h, s, v: clamp01(v + step) },
      ArrowDown: { h, s, v: clamp01(v - step) },
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    applyHsv(moves[e.key]);
  };

  const onHueKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const h = latest.current.hsv.h;
    const moves: Record<string, number> = {
      ArrowLeft: h - step,
      ArrowDown: h - step,
      ArrowRight: h + step,
      ArrowUp: h + step,
      Home: 0,
      End: 360,
    };
    if (moves[e.key] === undefined) return;
    e.preventDefault();
    applyHsv({ ...latest.current.hsv, h: Math.min(360, Math.max(0, moves[e.key])) });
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
    const t = text.trim();
    // Hex waits for all six digits, so "#abc" on the way to "#abcdef" doesn't flash a different colour.
    const complete = format !== "hex" || /^#?[0-9a-f]{6}$/i.test(t) || /^(rgb|hsl)/i.test(t);
    const parsed = complete ? parseColor(t, format) : null;
    if (parsed) applyHex(parsed);
  };

  const finishTyping = () => {
    if (draft !== null) {
      const parsed = parseColor(draft, format);
      if (parsed) applyHex(parsed);
    }
    setDraft(null);
  };

  const copy = async () => {
    if (!(await copyText(formatColor(hex, format)))) return;
    clearTimeout(copyTimer.current);
    setCopied(true);
    copyTimer.current = setTimeout(() => setCopied(false), 1400);
  };

  const pureHue = hsvToHex({ h: hsv.h, s: 1, v: 1 });

  return (
    <div className={`${wide ? "grid gap-x-5 gap-y-3.5 sm:grid-cols-2" : ""} ${className}`}>
      {/* Saturation across, brightness down */}
      <div
        ref={area}
        role="slider"
        tabIndex={0}
        aria-label={`${label}: saturation and brightness`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(hsv.s * 100)}
        aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
        onKeyDown={onAreaKey}
        {...areaDrag}
        className="relative h-[184px] min-h-full cursor-crosshair touch-none select-none rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#120f16]"
        style={{ backgroundColor: pureHue }}
      >
        <div
          className="absolute inset-0 rounded-[14px]"
          style={{ background: "linear-gradient(to right, #ffffff, rgba(255,255,255,0))" }}
        />
        <div
          className="absolute inset-0 rounded-[14px] ring-1 ring-inset ring-white/[0.08]"
          style={{ background: "linear-gradient(to top, #000000, rgba(0,0,0,0))" }}
        />
        <span
          className={THUMB}
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: hex }}
        />
      </div>

      <div className={wide ? "min-w-0" : "mt-3.5"}>
        {/* Eyedropper + hue */}
        <div className="flex items-center gap-3">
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
          <div
            ref={hueBar}
            role="slider"
            tabIndex={0}
            aria-label={`${label}: hue`}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            onKeyDown={onHueKey}
            {...hueDrag}
            className="relative h-[18px] flex-1 cursor-pointer touch-pan-y select-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#120f16]"
            style={{ background: HUE_GRADIENT }}
          >
            <span className={`${THUMB} top-1/2`} style={{ left: hueAt(hsv.h / 360), backgroundColor: pureHue }} />
          </div>
        </div>

        {/* Format, value, copy */}
        <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2">
          <button
            type="button"
            onClick={() => {
              setDraft(null);
              setFormat(FORMATS[(FORMATS.indexOf(format) + 1) % FORMATS.length]);
            }}
            aria-label={`Showing ${FORMAT_NAME[format]}. Switch format`}
            title="Switch between Hex, RGB and HSL"
            className={`${BOX} h-10 min-w-[54px] px-3 text-[13px] text-zinc-300 hover:text-white active:scale-[0.97]`}
          >
            {FORMAT_NAME[format]}
          </button>
          <input
            type="text"
            value={draft ?? formatColor(hex, format)}
            onChange={(e) => onType(e.target.value)}
            onBlur={finishTyping}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              else if (e.key === "Escape") setDraft(null);
            }}
            spellCheck={false}
            autoComplete="off"
            aria-label={`${label}: ${FORMAT_NAME[format]} value`}
            className="h-10 min-w-0 rounded-xl bg-[#1d1c22] px-3 text-center text-[14px] tabular-nums text-white outline-none transition-[box-shadow,background-color] hover:bg-[#222127] focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)]"
          />
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Copied" : `Copy ${FORMAT_NAME[format]} value`}
            title={copied ? "Copied" : "Copy"}
            className={`${BOX} flex h-10 w-10 items-center justify-center text-zinc-300 hover:text-white active:scale-95`}
          >
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>
          <span className="col-start-2 mt-1.5 text-center text-[11px] text-zinc-500">{FORMAT_HINT[format]}</span>
        </div>

        {/* Quick swatches */}
        <div className="mt-3 grid grid-cols-9 gap-1.5">
          {SWATCHES.map((s) => {
            const on = s === hex;
            return (
              <button
                key={s}
                type="button"
                onClick={() => applyHex(s)}
                aria-label={`Use ${s}`}
                aria-pressed={on}
                title={s}
                className={`aspect-square rounded-[8px] transition-transform duration-150 ease-out active:scale-90 ${
                  on
                    ? "ring-2 ring-white ring-offset-2 ring-offset-[#120f16]"
                    : "ring-1 ring-inset ring-white/[0.12] hover:scale-[1.08]"
                }`}
                style={{ backgroundColor: s }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
