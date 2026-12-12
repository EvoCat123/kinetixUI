"use client";

import type { ReactElement } from "react";
import { Shuffle } from "lucide-react";
import { SelectCell, SliderCell, ToggleCell } from "@/components/studio/ControlCells";
import { ColorCell, GroupLabel, MoreList, SMALL_BUTTON } from "@/components/lab/LabControls";
import {
  ANIM_KINDS,
  KIND_SPECS,
  STAGE_H,
  STAGE_W,
  type AnimKind,
  type BlendMode,
  type DashStyle,
  type LabShape,
  type PaintType,
  type ShapeAnim,
  type ShapeKind,
} from "@/lib/lab/scene";

const KIND_OPTIONS = (Object.keys(KIND_SPECS) as ShapeKind[]).map((k) => ({ value: k, label: KIND_SPECS[k].name }));
const PAINT_OPTIONS: { value: PaintType; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "linear", label: "Linear gradient" },
  { value: "radial", label: "Radial gradient" },
  { value: "none", label: "None" },
];
const DASH_OPTIONS: { value: DashStyle; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
];
const BLEND_OPTIONS: { value: BlendMode; label: string }[] = (
  ["normal", "screen", "multiply", "overlay", "lighten", "darken", "color-dodge", "soft-light", "difference", "exclusion"] as BlendMode[]
).map((b) => ({ value: b, label: b === "normal" ? "Normal" : b.replace("-", " ").replace(/^./, (c) => c.toUpperCase()) }));
const ANIM_OPTIONS = ANIM_KINDS.map((a) => ({ value: a.id, label: a.name }));

interface ShapeInspectorProps {
  shape: LabShape;
  openColor: string | null;
  setOpenColor: (key: string | null) => void;
  onChange: (part: Partial<LabShape>, key: string) => void;
}

/** Every setting of the picked shape, as rows of cells. */
export function ShapeInspector({ shape: s, openColor, setOpenColor, onChange }: ShapeInspectorProps) {
  const spec = KIND_SPECS[s.kind];
  const set = (key: keyof LabShape) => (v: number) => onChange({ [key]: v } as Partial<LabShape>, `${key}:${s.id}`);
  const setAnim = (part: Partial<ShapeAnim>) => onChange({ anim: { ...s.anim, ...part } }, `anim:${s.id}`);
  const colorCell = (key: string, label: string, value: string, apply: (hex: string) => void) => (
    <ColorCell
      key={key}
      label={label}
      value={value}
      open={openColor === key}
      onToggle={() => setOpenColor(openColor === key ? null : key)}
      onChange={apply}
    />
  );
  const gradient = s.fill.type === "linear" || s.fill.type === "radial";

  return (
    <div className="space-y-1.5">
      <GroupLabel>Shape</GroupLabel>
      <input
        value={s.name}
        onChange={(e) => onChange({ name: e.target.value }, `name:${s.id}`)}
        aria-label="Shape name"
        className="h-11 w-full rounded-xl bg-[#1b1a1f] px-3.5 text-[13px] text-white outline-none transition-colors hover:bg-[#1f1e24] focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.28)]"
      />
      <SelectCell label="Kind" value={s.kind} options={KIND_OPTIONS} onChange={(kind) => {
        const next = KIND_SPECS[kind];
        onChange(
          {
            kind,
            points: next.points ? Math.min(next.points.max, Math.max(next.points.min, next.points.default)) : s.points,
            inner: next.inner?.default ?? s.inner,
            strokeWidth: next.open && s.strokeWidth === 0 ? 10 : s.strokeWidth,
          },
          `kind:${s.id}`
        );
      }} />
      {spec.points && (
        <SliderCell label={spec.points.label} value={s.points} min={spec.points.min} max={spec.points.max} step={spec.points.step} defaultValue={spec.points.default} onChange={set("points")} />
      )}
      {spec.inner && (
        <SliderCell label={spec.inner.label} value={s.inner} min={spec.inner.min} max={spec.inner.max} step={spec.inner.step} defaultValue={spec.inner.default} onChange={set("inner")} />
      )}
      {spec.round && <SliderCell label="Roundness" value={s.roundness} min={0} max={1} step={0.01} defaultValue={0} onChange={set("roundness")} />}
      {spec.seeded && (
        <button type="button" onClick={() => onChange({ seed: Math.floor(Math.random() * 9999) + 1 }, `seed:${s.id}:${Math.random()}`)} className={`${SMALL_BUTTON} w-full`}>
          <Shuffle className="h-3.5 w-3.5" />
          New random shape
        </button>
      )}

      <GroupLabel>Fill</GroupLabel>
      <SelectCell label="Fill" value={s.fill.type} options={PAINT_OPTIONS} onChange={(type) => onChange({ fill: { ...s.fill, type } }, `filltype:${s.id}`)} />
      {s.fill.type !== "none" &&
        colorCell("fill-a", gradient ? "Color 1" : "Color", s.fill.a, (a) => onChange({ fill: { ...s.fill, a } }, `fa:${s.id}`))}
      {gradient && colorCell("fill-b", "Color 2", s.fill.b, (b) => onChange({ fill: { ...s.fill, b } }, `fb:${s.id}`))}
      {s.fill.type === "linear" && (
        <SliderCell label="Angle" value={s.fill.angle} min={0} max={360} step={1} defaultValue={90} onChange={(angle) => onChange({ fill: { ...s.fill, angle } }, `fangle:${s.id}`)} />
      )}
      <SliderCell label="Opacity" value={s.opacity} min={0} max={1} step={0.01} defaultValue={1} onChange={set("opacity")} />

      <GroupLabel>Size & position</GroupLabel>
      <MoreList shown={3}>
        {[
          <SliderCell key="w" label="Width" value={s.w} min={4} max={1600} step={1} defaultValue={220} onChange={set("w")} />,
          <SliderCell key="h" label="Height" value={s.h} min={4} max={1600} step={1} defaultValue={220} onChange={set("h")} />,
          <SliderCell key="r" label="Rotation" value={s.rotation} min={-180} max={180} step={1} defaultValue={0} onChange={set("rotation")} />,
          <SliderCell key="x" label="X" value={s.x} min={0} max={STAGE_W} step={1} defaultValue={STAGE_W / 2} onChange={set("x")} />,
          <SliderCell key="y" label="Y" value={s.y} min={0} max={STAGE_H} step={1} defaultValue={STAGE_H / 2} onChange={set("y")} />,
        ]}
      </MoreList>

      <GroupLabel>{spec.open ? "Line" : "Stroke"}</GroupLabel>
      {!spec.open && colorCell("stroke", "Stroke", s.stroke, (stroke) => onChange({ stroke }, `stroke:${s.id}`))}
      <SliderCell label={spec.open ? "Thickness" : "Stroke width"} value={s.strokeWidth} min={spec.open ? 1 : 0} max={60} step={0.5} defaultValue={spec.open ? 10 : 0} onChange={set("strokeWidth")} />
      <SelectCell label="Dash" value={s.dash} options={DASH_OPTIONS} onChange={(dash) => onChange({ dash }, `dash:${s.id}`)} />

      <GroupLabel>Effects</GroupLabel>
      <MoreList shown={3}>
        {[
          <SliderCell key="blur" label="Blur" value={s.blur} min={0} max={80} step={1} defaultValue={0} onChange={set("blur")} />,
          <SliderCell key="glow" label="Glow" value={s.glow} min={0} max={60} step={1} defaultValue={0} onChange={set("glow")} />,
          s.glow > 0 ? colorCell("glow", "Glow color", s.glowColor, (glowColor) => onChange({ glowColor }, `glowc:${s.id}`)) : null,
          <SliderCell key="shadow" label="Shadow" value={s.shadow} min={0} max={50} step={1} defaultValue={0} onChange={set("shadow")} />,
          <SelectCell key="blend" label="Blend" value={s.blend} options={BLEND_OPTIONS} onChange={(blend) => onChange({ blend }, `blend:${s.id}`)} />,
        ].filter((x): x is ReactElement => !!x)}
      </MoreList>

      <GroupLabel>Animation</GroupLabel>
      <SelectCell label="Animation" value={s.anim.kind} options={ANIM_OPTIONS} onChange={(kind: AnimKind) => setAnim({ kind })} />
      {s.anim.kind !== "none" && (
        <>
          <SliderCell label="Speed" value={s.anim.speed} min={0.05} max={4} step={0.05} defaultValue={1} onChange={(speed) => setAnim({ speed })} />
          <SliderCell label="Amount" value={s.anim.amount} min={-3} max={6} step={0.05} defaultValue={1} onChange={(amount) => setAnim({ amount })} />
          <SliderCell label="Delay" value={s.anim.delay} min={0} max={8} step={0.05} defaultValue={0} onChange={(delay) => setAnim({ delay })} />
          <ToggleCell label="Reverse" checked={s.anim.reverse} onChange={(reverse) => setAnim({ reverse })} />
        </>
      )}
    </div>
  );
}
