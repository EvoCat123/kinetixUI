"use client";

import { memo, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Search, Trash2 } from "lucide-react";
import { SceneSvg } from "@/components/lab/SceneSvg";
import { KIND_SPECS, SHAPE_LIBRARY, makeShape, shapePath, type LabScene, type LabShape, type LibraryItem } from "@/lib/lab/scene";
import { LAB_TEMPLATES, TEMPLATE_GROUPS, type LabTemplate } from "@/lib/lab/templates";

/** A shape's outline as a small icon. */
export function ShapeIcon({ shape, size = 36, color = "currentColor" }: { shape: Pick<LabShape, "kind" | "points" | "inner" | "roundness" | "seed" | "w" | "h">; size?: number; color?: string }) {
  const spec = KIND_SPECS[shape.kind];
  // Fit the shape's own proportions into a 100 × 100 box.
  const k = 80 / Math.max(shape.w, shape.h);
  const s = { ...shape, w: shape.w * k, h: shape.h * k, roundness: shape.roundness };
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} aria-hidden>
      <path
        d={shapePath(s)}
        fill={spec.open ? "none" : color}
        fillRule="evenodd"
        stroke={spec.open ? color : "none"}
        strokeWidth={spec.open ? 7 : 0}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const TemplateCard = memo(function TemplateCard({ t, scene, onPick }: { t: LabTemplate; scene: LabScene; onPick: (t: LabTemplate) => void }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={() => onPick(t)}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      className="group text-left outline-none"
      title={`Start from ${t.name}`}
    >
      <span className="block overflow-hidden rounded-xl ring-1 ring-white/[0.08] transition-[box-shadow,transform] group-hover:ring-white/30 group-focus-visible:ring-2 group-focus-visible:ring-white/60 group-active:scale-[0.98]">
        <SceneSvg scene={scene} prefix={`tpl-${t.id}`} still={!hover} className="block h-auto w-full" label={t.name} />
      </span>
      <span className="mt-1.5 block truncate px-0.5 text-[12px] text-zinc-400 group-hover:text-white">{t.name}</span>
    </button>
  );
});

export function TemplateGrid({ onPick }: { onPick: (t: LabTemplate) => void }) {
  const [group, setGroup] = useState<string>("All");
  // Built once: each template's preview.
  const previews = useMemo(() => LAB_TEMPLATES.map((t) => ({ t, scene: t.build() })), []);
  const shown = previews.filter((p) => group === "All" || p.t.group === group);
  return (
    <div>
      <div className="-mx-1 flex flex-wrap gap-1 px-1 pb-3">
        {["All", ...TEMPLATE_GROUPS].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroup(g)}
            aria-pressed={group === g}
            className={`h-7 rounded-full px-2.5 text-[12px] transition-colors ${
              group === g ? "bg-white text-black" : "bg-[#1b1a1f] text-zinc-400 hover:text-white"
            }`}
          >
            {g}
            {g === "All" && <span className="ml-1 opacity-60">{LAB_TEMPLATES.length}</span>}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">
        {shown.map(({ t, scene }) => (
          <TemplateCard key={t.id} t={t} scene={scene} onPick={onPick} />
        ))}
      </div>
    </div>
  );
}

export function ShapeGrid({ onAdd }: { onAdd: (item: LibraryItem) => void }) {
  const [query, setQuery] = useState("");
  const items = useMemo(() => SHAPE_LIBRARY.map((item) => ({ item, shape: makeShape(item.kind, item.part) })), []);
  const q = query.trim().toLowerCase();
  const shown = items.filter(({ item }) => !q || item.name.toLowerCase().includes(q) || KIND_SPECS[item.kind].name.toLowerCase().includes(q));
  return (
    <div>
      <label className="mb-3 flex h-9 items-center gap-2 rounded-xl bg-[#1b1a1f] px-3 text-zinc-500 focus-within:ring-1 focus-within:ring-white/25">
        <Search className="h-3.5 w-3.5" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Search ${SHAPE_LIBRARY.length} shapes…`}
          aria-label="Search shapes"
          className="w-full bg-transparent text-[13px] text-white outline-none placeholder:text-zinc-500"
        />
      </label>
      <div className="grid grid-cols-3 gap-1.5">
        {shown.map(({ item, shape }) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onAdd(item)}
            title={`Add a ${item.name.toLowerCase()}`}
            className="flex flex-col items-center gap-1.5 rounded-xl bg-[#1b1a1f] px-1 pb-2 pt-3 text-zinc-300 transition-colors hover:bg-[#25242a] hover:text-white active:scale-[0.97]"
          >
            <ShapeIcon shape={shape} size={34} />
            <span className="max-w-full truncate text-[11px] text-zinc-400">{item.name}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="py-6 text-center text-[12px] text-zinc-500">No shape called “{query}”.</p>}
    </div>
  );
}

interface LayerListProps {
  shapes: LabShape[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
  onMove: (id: string, dir: 1 | -1) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

/** Shapes from the top of the stack down. */
export function LayerList({ shapes, selectedId, onSelect, onToggle, onMove, onDuplicate, onDelete }: LayerListProps) {
  if (!shapes.length) return <p className="py-6 text-center text-[12px] text-zinc-500">No shapes yet. Add one from Shapes.</p>;
  const top = [...shapes].reverse();
  const icon = "flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-white/[0.08] hover:text-white disabled:opacity-25 disabled:pointer-events-none";
  return (
    <ul className="space-y-1">
      {top.map((s, i) => {
        const on = s.id === selectedId;
        return (
          <li key={s.id}>
            <div
              className={`group flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors ${
                on ? "bg-white/[0.09] text-white" : "text-zinc-400 hover:bg-white/[0.04]"
              }`}
            >
              <button type="button" onClick={() => onSelect(s.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-black/30 ${s.hidden ? "opacity-30" : ""}`}>
                  <ShapeIcon shape={s} size={20} color={s.fill.type === "none" ? s.stroke : s.fill.a} />
                </span>
                <span className={`truncate text-[12.5px] ${s.hidden ? "line-through opacity-50" : ""}`}>{s.name}</span>
              </button>
              <span className={`flex items-center ${on ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
                <button type="button" className={icon} disabled={i === 0} onClick={() => onMove(s.id, 1)} aria-label={`Bring ${s.name} forward`} title="Forward">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" className={icon} disabled={i === top.length - 1} onClick={() => onMove(s.id, -1)} aria-label={`Send ${s.name} back`} title="Back">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" className={icon} onClick={() => onDuplicate(s.id)} aria-label={`Duplicate ${s.name}`} title="Duplicate">
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button type="button" className={icon} onClick={() => onDelete(s.id)} aria-label={`Delete ${s.name}`} title="Delete">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </span>
              <button type="button" className={icon} onClick={() => onToggle(s.id)} aria-label={`${s.hidden ? "Show" : "Hide"} ${s.name}`} title={s.hidden ? "Show" : "Hide"}>
                {s.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
