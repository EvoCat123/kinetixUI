"use client";

import { useState } from "react";
import { ArrowLeftRight, Check, Copy, Dices, Plus, X } from "lucide-react";
import { SliderCell } from "@/components/studio/ControlCells";
import { Chip, ColorCell, GroupLabel, Segmented, SMALL_BUTTON } from "@/components/lab/LabControls";
import { textOn } from "@/lib/color";
import { copyText } from "@/lib/copyText";
import { harmonies, mixColors, mixSteps, randomColor, type MixMode } from "@/lib/lab/mix";

export interface MixerState {
  a: string;
  b: string;
  t: number;
  mode: MixMode;
}

interface MixerPanelProps {
  mixer: MixerState;
  setMixer: (next: MixerState) => void;
  palette: string[];
  setPalette: (next: string[]) => void;
  openColor: string | null;
  setOpenColor: (key: string | null) => void;
  /** Null when no shape is picked. */
  hasShape: boolean;
  applyFill: (hex: string) => void;
  applyGradient: (a: string, b: string) => void;
  applyStroke: (hex: string) => void;
}

/** Mix two colours, see the steps between them and their colour-wheel partners, keep the ones you like. */
export function MixerPanel({
  mixer,
  setMixer,
  palette,
  setPalette,
  openColor,
  setOpenColor,
  hasShape,
  applyFill,
  applyGradient,
  applyStroke,
}: MixerPanelProps) {
  const [copied, setCopied] = useState(false);
  const result = mixColors(mixer.a, mixer.b, mixer.t, mixer.mode);
  const steps = mixSteps(mixer.a, mixer.b, 7, mixer.mode);
  // A chip goes on the picked shape; with nothing picked it becomes colour A.
  const pick = (hex: string) => (hasShape ? applyFill(hex) : setMixer({ ...mixer, a: hex }));

  const copy = async () => {
    if (await copyText(result)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    }
  };

  return (
    <div className="space-y-1.5">
      <GroupLabel
        action={
          <span className="flex gap-1">
            <button
              type="button"
              onClick={() => setMixer({ ...mixer, a: mixer.b, b: mixer.a })}
              title="Swap A and B"
              aria-label="Swap A and B"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMixer({ ...mixer, a: randomColor(), b: randomColor() })}
              title="Two random colours"
              aria-label="Two random colours"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            >
              <Dices className="h-3.5 w-3.5" />
            </button>
          </span>
        }
      >
        Mix
      </GroupLabel>
      <ColorCell label="Color A" value={mixer.a} open={openColor === "mix-a"} onToggle={() => setOpenColor(openColor === "mix-a" ? null : "mix-a")} onChange={(a) => setMixer({ ...mixer, a })} />
      <ColorCell label="Color B" value={mixer.b} open={openColor === "mix-b"} onToggle={() => setOpenColor(openColor === "mix-b" ? null : "mix-b")} onChange={(b) => setMixer({ ...mixer, b })} />
      <Segmented
        label="How to mix"
        layoutId="lab-mix-mode"
        value={mixer.mode}
        onChange={(mode) => setMixer({ ...mixer, mode })}
        options={[
          { value: "perceptual", label: "Natural" },
          { value: "rgb", label: "RGB" },
        ]}
      />
      <SliderCell label="Mix" value={mixer.t} min={0} max={1} step={0.01} defaultValue={0.5} onChange={(t) => setMixer({ ...mixer, t })} />

      {/* The result */}
      <div
        className="flex h-[88px] items-end justify-between rounded-xl p-3 ring-1 ring-inset ring-white/10"
        style={{ background: `linear-gradient(90deg, ${mixer.a} 0%, ${result} 50%, ${mixer.b} 100%)` }}
      >
        <span className="rounded-lg px-2 py-1 font-mono text-[13px] font-medium" style={{ backgroundColor: result, color: textOn(result) }}>
          {result}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy the mixed colour"}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/40 text-white backdrop-blur hover:bg-black/55"
        >
          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
      <div className="flex gap-1">
        {steps.map((c, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setMixer({ ...mixer, t: i / (steps.length - 1) })}
            title={c}
            aria-label={`Mix ${Math.round((i / (steps.length - 1)) * 100)}%: ${c}`}
            className="h-7 flex-1 rounded-md ring-1 ring-inset ring-white/10 transition-transform hover:scale-y-110"
            style={{ backgroundColor: c }}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5 pt-1">
        <button type="button" disabled={!hasShape} onClick={() => applyFill(result)} className={SMALL_BUTTON}>
          Use as fill
        </button>
        <button type="button" disabled={!hasShape} onClick={() => applyStroke(result)} className={SMALL_BUTTON}>
          Use as stroke
        </button>
        <button type="button" disabled={!hasShape} onClick={() => applyGradient(mixer.a, mixer.b)} className={SMALL_BUTTON}>
          A → B gradient
        </button>
        <button type="button" onClick={() => !palette.includes(result) && setPalette([...palette, result].slice(-24))} className={SMALL_BUTTON}>
          <Plus className="h-3.5 w-3.5" />
          Save colour
        </button>
      </div>
      {!hasShape && <p className="px-1 text-[11.5px] text-zinc-500">Pick a shape on the canvas to paint it with these.</p>}

      <GroupLabel>Matches for {result}</GroupLabel>
      <div className="space-y-2 rounded-xl bg-[#1b1a1f] p-3">
        {harmonies(result).map((h) => (
          <div key={h.id} className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-zinc-400">{h.name}</span>
            <span className="flex gap-1">
              {h.colors.map((c, i) => (
                <Chip key={i} color={c} size={24} onClick={() => pick(c)} title={`${hasShape ? "Fill with" : "Use"} ${c}`} />
              ))}
            </span>
          </div>
        ))}
      </div>

      <GroupLabel>Saved colours</GroupLabel>
      {palette.length === 0 ? (
        <p className="px-1 text-[11.5px] text-zinc-500">Colours you save stay here between visits.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {palette.map((c) => (
            <span key={c} className="group relative">
              <Chip color={c} onClick={() => pick(c)} title={`${hasShape ? "Fill with" : "Use"} ${c}`} />
              <button
                type="button"
                onClick={() => setPalette(palette.filter((x) => x !== c))}
                aria-label={`Remove ${c}`}
                className="absolute -right-1.5 -top-1.5 hidden h-4 w-4 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 ring-1 ring-white/20 group-hover:flex"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
