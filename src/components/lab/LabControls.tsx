"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { ColorPicker } from "@/components/studio/ColorPicker";
import { normalizeHex } from "@/lib/color";

interface ColorCellProps {
  label: string;
  value: string;
  open: boolean;
  onToggle: () => void;
  onChange: (hex: string) => void;
}

/** "Color  [swatch] [#4f7cff]": the swatch opens a full picker under the row, the field takes a typed hex. */
export function ColorCell({ label, value, open, onToggle, onChange }: ColorCellProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div>
      <div className="flex h-11 items-center justify-between gap-2 rounded-xl bg-[#1b1a1f] pl-3.5 pr-1.5 text-[13px]">
        <span className="truncate text-zinc-400">{label}</span>
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-label={`${open ? "Close" : "Open"} the ${label.toLowerCase()} picker`}
            className={`h-7 w-7 rounded-lg ring-1 ring-inset transition-transform active:scale-95 ${
              open ? "ring-white/60" : "ring-white/15"
            }`}
            style={{ backgroundColor: value }}
          />
          <input
            value={draft ?? value}
            onChange={(e) => {
              setDraft(e.target.value);
              const hex = /^#?[0-9a-f]{6}$/i.test(e.target.value.trim()) ? normalizeHex(e.target.value) : null;
              if (hex) onChange(hex);
            }}
            onBlur={() => {
              const hex = draft !== null ? normalizeHex(draft) : null;
              if (hex) onChange(hex);
              setDraft(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setDraft(null);
            }}
            spellCheck={false}
            aria-label={`${label} hex`}
            className="h-8 w-[88px] rounded-lg bg-[#26252b] px-2.5 font-mono text-[12.5px] text-white outline-none focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)]"
          />
        </span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="-mx-1 overflow-hidden px-1"
          >
            <ColorPicker label={label} value={value} onChange={onChange} className="mb-1 mt-2 rounded-xl bg-[#141318] p-3" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A small heading over a group of cells. */
export function GroupLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pb-1.5 pt-3 first:pt-0">
      <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">{children}</span>
      {action}
    </div>
  );
}

/** Shows the first `shown` children and a "N more" button for the rest, like the editor's long lists. */
export function MoreList({ children, shown }: { children: ReactNode[]; shown: number }) {
  const [open, setOpen] = useState(false);
  const items = children.filter(Boolean);
  const hidden = items.length - shown;
  return (
    <>
      {open || hidden <= 0 ? items : items.slice(0, shown)}
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="mx-auto mt-1 flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-[#1f1e24] px-3.5 text-[12.5px] text-zinc-300 transition-colors hover:text-white active:scale-[0.97]"
        >
          {open ? "Less" : `${hidden} more`}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    </>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
  label: string;
  layoutId: string;
}

/** A row of tabs with a sliding highlight. */
export function Segmented<T extends string>({ value, options, onChange, label, layoutId }: SegmentedProps<T>) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-xl bg-[#1b1a1f] p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`relative flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-medium transition-colors ${
              on ? "text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {on && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg bg-[#2e2d34]"
              />
            )}
            <span className="relative flex items-center gap-1.5">
              {o.icon}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** A colour chip that does something when pressed. */
export function Chip({ color, onClick, title, size = 28 }: { color: string; onClick: () => void; title?: string; size?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? color}
      aria-label={title ?? color}
      className="shrink-0 rounded-lg ring-1 ring-inset ring-white/15 transition-transform hover:scale-110 active:scale-95"
      style={{ backgroundColor: color, width: size, height: size }}
    />
  );
}

export const SMALL_BUTTON =
  "flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#1b1a1f] px-3 text-[12.5px] text-zinc-300 transition-colors hover:bg-[#232228] hover:text-white active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35";
