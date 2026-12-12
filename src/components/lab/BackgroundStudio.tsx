"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Code2, Dices, Download, FileCode2, Maximize2, Palette, Pause, Play, RotateCcw, Shuffle } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { BackgroundCanvas } from "@/components/lab/BackgroundCanvas";
import { ColorCell, GroupLabel, MoreList, SMALL_BUTTON } from "@/components/lab/LabControls";
import { LabModeTabs } from "@/components/lab/LabModeTabs";
import { SelectCell, SliderCell } from "@/components/studio/ControlCells";
import { bgRuntimeSource } from "@/generated/bgRuntimeSource";
import { copyText } from "@/lib/copyText";
import { requestNativeFullscreen } from "@/lib/fullscreen";
import { DEFAULT_HOME_ACCENT, onHomeAccentChange, readHomeAccent } from "@/lib/homeAccent";
import {
  BG_PRESETS,
  BG_PRESET_MAP,
  FINISH_DEFS,
  defaultSettings,
  exportHtml,
  exportReact,
  parseSettings,
  shuffleColors,
  shuffleParams,
  type BgParamDef,
  type BgPreset,
  type BgSettings,
} from "@/lib/lab/backgrounds";
import type { BgHandle } from "@/lib/lab/bgRuntime";

const SAVE_KEY = "kinetixui:lab-backgrounds";
const SURFACE = "bg-[#18141d]";
const EDGE = "border-[#a78bfa]/[0.1]";

interface Saved {
  current: string;
  byId: Record<string, BgSettings>;
}

function readSaved(): Saved {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? "null") as Partial<Saved> | null;
    const current = raw?.current && BG_PRESET_MAP[raw.current] ? raw.current : BG_PRESETS[0].id;
    const byId: Record<string, BgSettings> = {};
    for (const p of BG_PRESETS) if (raw?.byId?.[p.id]) byId[p.id] = parseSettings(p, raw.byId[p.id]);
    return { current, byId };
  } catch {
    return { current: BG_PRESETS[0].id, byId: {} };
  }
}

/** A small picture of a background for the list: its colours, laid out roughly like it. */
function thumbStyle(p: BgPreset, s: BgSettings) {
  const c = s.colors;
  switch (p.id) {
    case "hologram-mountains":
      return {
        background: `repeating-linear-gradient(0deg, ${c[1]}22 0 1px, transparent 1px 6px), linear-gradient(170deg, transparent 52%, ${c[1]}aa 53%, transparent 58%), linear-gradient(195deg, transparent 58%, ${c[2]}aa 59%, transparent 64%), linear-gradient(${c[0]}, ${c[3]})`,
      };
    case "retro-grid":
      return {
        background: `radial-gradient(circle at 50% 58%, ${c[2]} 0 18%, transparent 19%), repeating-linear-gradient(90deg, ${c[4]}88 0 1px, transparent 1px 12px) bottom / 100% 40% no-repeat, linear-gradient(${c[0]}, ${c[1]} 60%, ${c[5]} 60%)`,
      };
    case "mesh-gradient":
      return {
        background: `radial-gradient(at 20% 25%, ${c[0]} 0, transparent 55%), radial-gradient(at 80% 20%, ${c[1]} 0, transparent 55%), radial-gradient(at 70% 85%, ${c[2]} 0, transparent 55%), radial-gradient(at 15% 80%, ${c[3]} 0, transparent 55%), ${c[4]}`,
      };
    case "aurora":
      return {
        background: `radial-gradient(ellipse 80% 35% at 50% 55%, ${c[2]}bb, transparent 70%), radial-gradient(ellipse 70% 30% at 40% 35%, ${c[3]}99, transparent 70%), linear-gradient(${c[0]}, ${c[1]})`,
      };
    case "silk-waves":
      return {
        background: `repeating-radial-gradient(ellipse 140% 60% at 50% 120%, transparent 0 7px, ${c[2]}66 8px, transparent 9px), linear-gradient(90deg, ${c[1]}33, ${c[3]}33), ${c[0]}`,
      };
    case "starfield":
      return {
        background: `radial-gradient(1.5px 1.5px at 20% 30%, ${c[1]}, transparent), radial-gradient(1.5px 1.5px at 70% 60%, ${c[1]}, transparent), radial-gradient(1px 1px at 40% 80%, ${c[1]}, transparent), radial-gradient(1px 1px at 85% 20%, ${c[1]}, transparent), radial-gradient(at 30% 60%, ${c[2]}aa, transparent 60%), radial-gradient(at 75% 35%, ${c[3]}aa, transparent 60%), ${c[0]}`,
      };
    default:
      return { background: `linear-gradient(135deg, ${c.join(", ")})` };
  }
}

/**
 * The Background studio: pick a live background (a 3D hologram flight, a mesh gradient, an aurora…), change every
 * colour freely and every control the background has, then copy it as a React component or an HTML page, or save a
 * PNG. Each background keeps its own settings in this browser.
 */
export function BackgroundStudio() {
  const [accent, setAccent] = useState(DEFAULT_HOME_ACCENT);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [paused, setPaused] = useState(false);
  const [openColor, setOpenColor] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState<"react" | "html" | null>(null);
  const handle = useRef<BgHandle | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    setAccent(readHomeAccent());
    setSaved(readSaved());
    return onHomeAccentChange(setAccent);
  }, []);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
      } catch {
        // Private mode or full: the work stays on screen, it just isn't kept.
      }
    }, 300);
    return () => clearTimeout(t);
  }, [saved]);

  const say = (text: string) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const preset = BG_PRESET_MAP[saved?.current ?? BG_PRESETS[0].id];
  const settings = saved?.byId[preset.id] ?? defaultSettings(preset);

  const update = useCallback(
    (fn: (s: BgSettings) => BgSettings) =>
      setSaved((cur) => {
        if (!cur) return cur;
        const p = BG_PRESET_MAP[cur.current];
        const s = cur.byId[p.id] ?? defaultSettings(p);
        return { ...cur, byId: { ...cur.byId, [p.id]: fn(s) } };
      }),
    []
  );

  const pick = (id: string) => {
    setSaved((cur) => (cur ? { ...cur, current: id } : cur));
    setOpenColor(null);
  };

  const setColor = (i: number, hex: string) => update((s) => ({ ...s, colors: s.colors.map((c, j) => (j === i ? hex : c)) }));
  const setParam = (i: number, v: number) => update((s) => ({ ...s, params: s.params.map((x, j) => (j === i ? v : x)) }));
  const setFinish = (i: number, v: number) => update((s) => ({ ...s, finish: s.finish.map((x, j) => (j === i ? v : x)) }));

  const copy = async (kind: "react" | "html") => {
    const code = kind === "react" ? exportReact(preset, settings, bgRuntimeSource) : exportHtml(preset, settings, bgRuntimeSource);
    if (await copyText(code)) {
      setCopied(kind);
      setTimeout(() => setCopied(null), 1400);
      say(kind === "react" ? "React component copied" : "HTML page copied");
    }
  };

  const downloadPng = () => {
    const url = handle.current?.snapshot();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `${preset.id}.png`;
    a.click();
  };

  const paramCell = (d: BgParamDef, i: number, value: number, onChange: (v: number) => void, defaultValue: number) =>
    d.options ? (
      <SelectCell
        key={d.key}
        label={d.label}
        value={String(Math.round(value))}
        options={d.options.map((label, j) => ({ value: String(j), label }))}
        onChange={(v) => onChange(Number(v))}
      />
    ) : (
      <SliderCell key={d.key} label={d.label} value={value} min={d.min} max={d.max} step={d.step} defaultValue={defaultValue} onChange={onChange} />
    );

  const defaults = defaultSettings(preset);
  const iconButton =
    "flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-95";

  return (
    <div className="relative min-h-screen bg-[#120F16] text-zinc-100">
      <SiteHeader current="lab" accent={accent} wide />

      <main className="relative z-10 grid gap-4 px-4 pb-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-5 xl:grid-cols-[260px_minmax(0,1fr)_340px] xl:gap-0 xl:px-0 xl:pb-0">
        {/* Left: the backgrounds */}
        <aside
          aria-label="Backgrounds"
          className={`order-3 rounded-[18px] border ${EDGE} ${SURFACE} lg:col-span-2 xl:order-none xl:col-span-1 xl:rounded-none xl:border-y-0 xl:border-l-0`}
        >
          <div className="flex flex-col p-3 [&>*]:shrink-0 xl:sticky xl:top-0 xl:h-[calc(100svh-76px)] xl:overflow-y-auto xl:px-4">
            <GroupLabel>Backgrounds · {BG_PRESETS.length}</GroupLabel>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-1">
              {BG_PRESETS.map((p) => {
                const on = p.id === preset.id;
                const s = saved?.byId[p.id] ?? defaultSettings(p);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => pick(p.id)}
                      aria-pressed={on}
                      className={`group w-full rounded-xl p-1.5 text-left transition-colors ${
                        on ? "bg-white/[0.07] ring-1 ring-inset ring-white/20" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <span className="block aspect-[16/7] w-full rounded-lg ring-1 ring-inset ring-white/10" style={thumbStyle(p, s)} />
                      <span className="block px-1 pb-0.5 pt-1.5 text-[12.5px] font-medium text-zinc-200">{p.name}</span>
                      <span className="hidden px-1 pb-1 text-[11.5px] leading-snug text-zinc-500 xl:block">{p.blurb}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Middle: the preview */}
        <section aria-label="Preview" className="order-1 min-w-0 xl:order-none xl:px-6 xl:py-5">
          <div className="mb-4">
            <LabModeTabs current="background" />
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="mr-auto min-w-0">
              <h1 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-white">
                <Palette className="h-4 w-4" style={{ color: accent }} />
                Background Studio
              </h1>
              <p className="text-[12px] text-zinc-500">
                {saved ? (
                  <>
                    <span className="text-zinc-300">{preset.name}</span> · {preset.blurb}
                  </>
                ) : (
                  "Loading…"
                )}
              </p>
            </div>
            <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.06] bg-[#18141d] p-0.5">
              <button type="button" className={iconButton} onClick={() => setPaused(!paused)} aria-label={paused ? "Play" : "Pause"} title={paused ? "Play" : "Pause"}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              <button
                type="button"
                className={iconButton}
                onClick={() => update((s) => ({ ...s, params: shuffleParams(preset), colors: shuffleColors(preset) }))}
                aria-label="Surprise me: new colours and controls"
                title="Surprise me"
              >
                <Dices className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={iconButton}
                onClick={() => {
                  update(() => defaultSettings(preset));
                  say(`${preset.name} reset`);
                }}
                aria-label="Reset this background"
                title="Reset"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                className={iconButton}
                onClick={() => stage.current && requestNativeFullscreen(stage.current)}
                aria-label="Full screen"
                title="Full screen"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
            <button type="button" onClick={() => copy("react")} className={`${SMALL_BUTTON} border border-white/[0.06]`}>
              {copied === "react" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Code2 className="h-3.5 w-3.5" />}
              Copy React
            </button>
            <button type="button" onClick={() => copy("html")} className={`${SMALL_BUTTON} border border-white/[0.06]`}>
              {copied === "html" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <FileCode2 className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">HTML</span>
            </button>
            <button type="button" onClick={downloadPng} className={`${SMALL_BUTTON} border border-white/[0.06]`} aria-label="Download PNG">
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">PNG</span>
            </button>
          </div>

          <div
            ref={stage}
            className="relative aspect-[16/10] w-full overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#0b0b0f] shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] [&:fullscreen]:aspect-auto [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
          >
            {saved && <BackgroundCanvas preset={preset} settings={settings} paused={paused} handleRef={handle} />}
            <AnimatePresence>
              {toast && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-3.5 py-1.5 text-[12px] text-white backdrop-blur"
                >
                  {toast}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <p className="mt-3 text-[11.5px] leading-relaxed text-zinc-500">
            Move the pointer over the preview to steer it. Double-click any slider to put it back. Each background keeps
            its own settings.
          </p>
        </section>

        {/* Right: customize */}
        <aside
          aria-label="Customize"
          className={`order-2 rounded-[18px] border ${EDGE} ${SURFACE} xl:order-none xl:rounded-none xl:border-y-0 xl:border-r-0`}
        >
          <div className="flex flex-col gap-1.5 p-3 pb-8 [&>*]:shrink-0 xl:sticky xl:top-0 xl:h-[calc(100svh-76px)] xl:overflow-y-auto xl:px-4">
            <div className="flex items-center justify-between px-1 pb-2">
              <span className="text-[15px] font-semibold text-white">Customize</span>
            </div>
            {saved && (
              <>
                <GroupLabel
                  action={
                    <button
                      type="button"
                      onClick={() => update((s) => ({ ...s, colors: shuffleColors(preset) }))}
                      className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] text-zinc-400 transition-colors hover:text-white"
                    >
                      <Shuffle className="h-3 w-3" />
                      Shuffle
                    </button>
                  }
                >
                  Colours
                </GroupLabel>
                <div className="flex flex-wrap gap-1.5 px-0.5 pb-1">
                  {preset.palettes.map((pal) => (
                    <button
                      key={pal.name}
                      type="button"
                      onClick={() => update((s) => ({ ...s, colors: [...pal.colors] }))}
                      title={pal.name}
                      className="flex h-7 items-center gap-1.5 rounded-full bg-[#1b1a1f] pl-1 pr-2.5 text-[11.5px] text-zinc-300 ring-1 ring-inset ring-white/[0.06] transition-colors hover:text-white"
                    >
                      <span className="flex -space-x-1">
                        {pal.colors.slice(0, 4).map((c, i) => (
                          <span key={i} className="h-4 w-4 rounded-full ring-1 ring-[#1b1a1f]" style={{ backgroundColor: c }} />
                        ))}
                      </span>
                      {pal.name}
                    </button>
                  ))}
                </div>
                {preset.colors.map((c, i) => (
                  <ColorCell
                    key={`${preset.id}:${c.key}`}
                    label={c.label}
                    value={settings.colors[i]}
                    open={openColor === c.key}
                    onToggle={() => setOpenColor(openColor === c.key ? null : c.key)}
                    onChange={(hex) => setColor(i, hex)}
                  />
                ))}

                <GroupLabel>Controls</GroupLabel>
                <MoreList key={preset.id} shown={8}>
                  {preset.params.map((d, i) => paramCell(d, i, settings.params[i], (v) => setParam(i, v), defaults.params[i]))}
                </MoreList>

                <GroupLabel>Finish</GroupLabel>
                <MoreList key={`${preset.id}:finish`} shown={3}>
                  {FINISH_DEFS.map((d, i) => paramCell(d, i, settings.finish[i], (v) => setFinish(i, v), defaults.finish[i]))}
                </MoreList>
              </>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
