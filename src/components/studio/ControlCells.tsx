"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { formatValue, snapToStep } from "@/lib/animations";

const CELL = "relative h-11 select-none overflow-hidden rounded-xl bg-[#1b1a1f] text-[13px]";

interface SliderCellProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  onChange: (value: number) => void;
}

/**
 * A slider drawn as a filled bar with tick marks. Mouse: press and drag anywhere. Touch: drag sideways (scrolling the
 * page up and down still works) or tap a spot. Keyboard: arrows (Shift for bigger steps), Home, End.
 * Double-click puts it back to its default.
 */
export function SliderCell({ label, value, min, max, step, defaultValue, onChange }: SliderCellProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const range = { min, max, step };
  const frac = Math.min(1, Math.max(0, (value - min) / (max - min)));

  const setFromX = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const next = snapToStep(min + f * (max - min), range);
    if (next !== value) onChange(next);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, dragging: false };
    if (e.pointerType === "mouse") {
      drag.current.dragging = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setFromX(e.clientX);
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (!d.dragging) {
      const dx = Math.abs(e.clientX - d.x);
      const dy = Math.abs(e.clientY - d.y);
      if (dx > 6 && dx > dy) {
        d.dragging = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      } else if (dy > 8) {
        drag.current = null;
        return;
      } else return;
    }
    setFromX(e.clientX);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.dragging) setFromX(e.clientX);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = e.shiftKey ? 10 : 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") next = value + step * big;
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = value - step * big;
    else if (e.key === "PageUp") next = value + step * 10;
    else if (e.key === "PageDown") next = value - step * 10;
    else if (e.key === "Home") next = min;
    else if (e.key === "End") next = max;
    if (next === null) return;
    e.preventDefault();
    onChange(snapToStep(next, range));
  };

  const shown = formatValue(value, step);

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={shown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={onKeyDown}
      onDoubleClick={() => onChange(defaultValue)}
      title="Drag to change · double-click to reset"
      className={`${CELL} group cursor-ew-resize touch-pan-y outline-none transition-colors hover:bg-[#1f1e24] focus-visible:ring-2 focus-visible:ring-white/35`}
    >
      {/* Fill, with its handle just inside the right edge */}
      <div
        className="absolute inset-y-0 left-0 rounded-xl bg-[#2a292f] transition-colors group-hover:bg-[#2e2d34]"
        style={{ width: `calc(14px + ${frac} * (100% - 14px))` }}
      >
        <span className="absolute right-[7px] top-1/2 h-[18px] w-[3px] -translate-y-1/2 rounded-full bg-[#78777e]" />
      </div>
      {/* Tick marks across the whole track */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-3 top-1/2 h-2.5 -translate-y-1/2 opacity-70"
        style={{
          backgroundImage: "linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px)",
          backgroundSize: "calc((100% - 1px) / 8) 100%",
        }}
      />
      <div className="pointer-events-none relative flex h-full items-center justify-between gap-2 px-3.5">
        <span className="truncate text-zinc-400">{label}</span>
        <span className="font-medium tabular-nums text-white">{shown}</span>
      </div>
    </div>
  );
}

interface SelectCellProps {
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
  /** Shown before the chosen option's name. */
  leading?: ReactNode;
}

/** A dropdown that looks like the other cells. The native select opens on tap, so phones get their own picker. */
export function SelectCell({ label, value, options, onChange, leading }: SelectCellProps) {
  const current = options.find((o) => o.value === value);
  return (
    <label
      className={`${CELL} flex cursor-pointer items-center justify-between gap-2 px-3.5 transition-colors hover:bg-[#1f1e24] focus-within:ring-2 focus-within:ring-white/35`}
    >
      <span className="text-zinc-400">{label}</span>
      <span className="flex min-w-0 items-center gap-2 text-white">
        {leading}
        <span className="truncate">{current?.label}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
      </span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface ToggleCellProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function ToggleCell({ label, checked, onChange }: ToggleCellProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`${CELL} flex w-full items-center justify-between gap-2 px-3.5 text-left outline-none transition-colors hover:bg-[#1f1e24] focus-visible:ring-2 focus-visible:ring-white/35`}
    >
      <span className="text-zinc-400">{label}</span>
      <span
        className={`relative h-6 w-[42px] shrink-0 rounded-full transition-colors duration-200 ${
          checked ? "bg-[#d6d5da]" : "bg-[#2e2d33]"
        }`}
      >
        <span
          className={`absolute top-[3px] h-[18px] w-[18px] rounded-full transition-[left,background-color] duration-200 ${
            checked ? "left-[21px] bg-[#1b1a1f]" : "left-[3px] bg-[#77767c]"
          }`}
        />
      </span>
    </button>
  );
}

interface ColorCellProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

/** One colour: a swatch and its name. Tapping opens the system colour picker. */
export function ColorCell({ label, value, onChange }: ColorCellProps) {
  return (
    <label
      className={`${CELL} flex cursor-pointer items-center gap-2.5 px-3 transition-colors hover:bg-[#1f1e24] focus-within:ring-2 focus-within:ring-white/35`}
    >
      <span className="h-5 w-5 shrink-0 rounded-md ring-1 ring-white/20" style={{ backgroundColor: value }} />
      <span className="min-w-0">
        <span className="block truncate text-[12px] leading-tight text-zinc-300">{label}</span>
        <span className="block font-mono text-[10px] uppercase leading-tight text-zinc-500">{value.replace("#", "")}</span>
      </span>
      <input
        type="color"
        aria-label={`${label} colour`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
