"use client";

import { useState } from "react";
import { Palette, RotateCcw } from "lucide-react";
import { SelectCell, SliderCell } from "@/components/studio/ControlCells";
import { ColorCell, GroupLabel, MoreList } from "@/components/lab/LabControls";
import { ColorPicker } from "@/components/studio/ColorPicker";
import { adjustColor } from "@/lib/lab/mix";
import {
  DEFAULT_ADJUST,
  mapColors,
  replaceColor,
  sceneColors,
  type BgPattern,
  type LabBackground,
  type LabScene,
  type SceneAdjust,
} from "@/lib/lab/scene";

const BG_TYPES: { value: LabBackground["type"]; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "linear", label: "Linear gradient" },
  { value: "radial", label: "Radial gradient" },
];
const PATTERNS: { value: BgPattern; label: string }[] = [
  { value: "none", label: "None" },
  { value: "grid", label: "Grid" },
  { value: "dots", label: "Dots" },
  { value: "lines", label: "Lines" },
  { value: "diagonal", label: "Diagonal" },
  { value: "checker", label: "Checker" },
];

interface ScenePanelProps {
  scene: LabScene;
  apply: (fn: (s: LabScene) => LabScene, key?: string) => void;
  openColor: string | null;
  setOpenColor: (key: string | null) => void;
}

/** The background, every colour in the scene (change one and it changes everywhere), and whole-scene colour tweaks. */
export function ScenePanel({ scene, apply, openColor, setOpenColor }: ScenePanelProps) {
  const bg = scene.bg;
  const setBg = (part: Partial<LabBackground>, key: string) => apply((s) => ({ ...s, bg: { ...s.bg, ...part } }), `bg:${key}`);
  const setAdjust = (part: Partial<SceneAdjust>, key: string) =>
    apply((s) => ({ ...s, adjust: { ...s.adjust, ...part } }), `adjust:${key}`);
  const colors = sceneColors(scene);
  // The colour being swapped: it follows the picker, so the swap keeps working while dragging.
  const [swap, setSwap] = useState<string | null>(null);
  const adjusted =
    scene.adjust.hue !== 0 || scene.adjust.saturation !== 1 || scene.adjust.brightness !== 1 || scene.adjust.contrast !== 1;

  const cc = (key: string, label: string, value: string, onChange: (hex: string) => void) => (
    <ColorCell key={key} label={label} value={value} open={openColor === key} onToggle={() => setOpenColor(openColor === key ? null : key)} onChange={onChange} />
  );

  return (
    <div className="space-y-1.5">
      <GroupLabel>Background</GroupLabel>
      <SelectCell label="Type" value={bg.type} options={BG_TYPES} onChange={(type) => setBg({ type }, "type")} />
      {cc("bg-a", bg.type === "solid" ? "Color" : "Color 1", bg.a, (a) => setBg({ a }, "a"))}
      {bg.type !== "solid" && cc("bg-b", "Color 2", bg.b, (b) => setBg({ b }, "b"))}
      {bg.type === "linear" && <SliderCell label="Angle" value={bg.angle} min={0} max={360} step={1} defaultValue={90} onChange={(angle) => setBg({ angle }, "angle")} />}
      <SelectCell label="Pattern" value={bg.pattern} options={PATTERNS} onChange={(pattern) => setBg({ pattern }, "pattern")} />
      {bg.pattern !== "none" && (
        <MoreList shown={1}>
          {[
            <SliderCell key="po" label="Pattern strength" value={bg.patternOpacity} min={0} max={1} step={0.01} defaultValue={0.08} onChange={(patternOpacity) => setBg({ patternOpacity }, "po")} />,
            <SliderCell key="ps" label="Pattern size" value={bg.patternSize} min={8} max={160} step={1} defaultValue={40} onChange={(patternSize) => setBg({ patternSize }, "ps")} />,
            cc("bg-p", "Pattern color", bg.patternColor, (patternColor) => setBg({ patternColor }, "pc")),
          ]}
        </MoreList>
      )}
      <SliderCell label="Vignette" value={bg.vignette} min={0} max={1} step={0.01} defaultValue={0} onChange={(vignette) => setBg({ vignette }, "vig")} />

      <GroupLabel
        action={
          <button
            type="button"
            onClick={() => {
              const turn = 40 + Math.random() * 280;
              apply((s) => mapColors(s, (c) => adjustColor(c, { hue: turn })), `shuffle:${Math.random()}`);
              setSwap(null);
            }}
            className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <Palette className="h-3 w-3" />
            Shuffle hues
          </button>
        }
      >
        Colour changer
      </GroupLabel>
      <p className="px-1 pb-1 text-[11.5px] leading-relaxed text-zinc-500">
        Every colour in the scene. Change one and every shape using it changes too.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setSwap(swap === c ? null : c)}
            aria-pressed={swap === c}
            title={c}
            aria-label={`Change ${c} everywhere`}
            className={`h-8 w-8 rounded-lg ring-inset transition-transform hover:scale-110 active:scale-95 ${
              swap === c ? "ring-2 ring-white" : "ring-1 ring-white/15"
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
      {swap && colors.includes(swap) && (
        <ColorPicker
          label={`Replace ${swap}`}
          value={swap}
          onChange={(next) => {
            if (next === swap) return;
            apply((s) => replaceColor(s, swap, next), `swap:${swap}`);
            setSwap(next);
          }}
          className="mt-2 rounded-xl bg-[#141318] p-3"
        />
      )}

      <GroupLabel
        action={
          <button
            type="button"
            disabled={!adjusted}
            onClick={() => apply((s) => ({ ...s, adjust: { ...DEFAULT_ADJUST } }), "adjust:reset")}
            className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-35"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        }
      >
        Adjust everything
      </GroupLabel>
      <SliderCell label="Hue shift" value={scene.adjust.hue} min={-180} max={180} step={1} defaultValue={0} onChange={(hue) => setAdjust({ hue }, "hue")} />
      <SliderCell label="Saturation" value={scene.adjust.saturation} min={0} max={2} step={0.01} defaultValue={1} onChange={(saturation) => setAdjust({ saturation }, "sat")} />
      <SliderCell label="Brightness" value={scene.adjust.brightness} min={0.2} max={2} step={0.01} defaultValue={1} onChange={(brightness) => setAdjust({ brightness }, "bri")} />
      <SliderCell label="Contrast" value={scene.adjust.contrast} min={0.2} max={2} step={0.01} defaultValue={1} onChange={(contrast) => setAdjust({ contrast }, "con")} />
    </div>
  );
}
