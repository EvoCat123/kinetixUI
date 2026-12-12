"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Blend,
  Check,
  Code2,
  Copy,
  Download,
  Layers,
  LayoutTemplate,
  Mountain,
  Pause,
  Play,
  Redo2,
  Shapes,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { HologramBackdrop } from "@/components/lab/HologramBackdrop";
import { LayerList, ShapeGrid, TemplateGrid } from "@/components/lab/LabLibrary";
import { LabModeTabs } from "@/components/lab/LabModeTabs";
import { Segmented, SMALL_BUTTON } from "@/components/lab/LabControls";
import { LabStage } from "@/components/lab/LabStage";
import { MixerPanel, type MixerState } from "@/components/lab/MixerPanel";
import { ScenePanel } from "@/components/lab/ScenePanel";
import { ShapeInspector } from "@/components/lab/ShapeInspector";
import { copyText } from "@/lib/copyText";
import { DEFAULT_HOME_ACCENT, onHomeAccentChange, readHomeAccent } from "@/lib/homeAccent";
import { commit, redo, startHistory, undo, type History } from "@/lib/lab/history";
import {
  LAB_KEYFRAMES,
  STAGE_H,
  STAGE_W,
  makeShape,
  newId,
  parseScene,
  type LabScene,
  type LabShape,
  type LibraryItem,
} from "@/lib/lab/scene";
import { LAB_TEMPLATES, type LabTemplate } from "@/lib/lab/templates";

const SAVE_KEY = "kinetixui:lab-scene";
const PALETTE_KEY = "kinetixui:lab-palette";
const HOLOGRAM_KEY = "kinetixui:lab-hologram";
const FIRST_TEMPLATE = "sunset-orbs";

const SURFACE = "bg-[#18141d]/85 backdrop-blur-xl";
const EDGE = "border-[#a78bfa]/[0.1]";

/** New shapes take these colours in turn, so a few in a row don't all look the same. */
const NEW_COLORS = ["#4f7cff", "#ff6b9d", "#ffd166", "#06d6a0", "#a78bfa", "#ff8c42", "#22d3ee"];

type LeftTab = "templates" | "shapes" | "layers";
type RightTab = "shape" | "mixer" | "scene";

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full: the work stays on screen, it just isn't kept.
  }
}

/** The stage as a standalone animated SVG file, without the editor's handles. */
function exportSvg(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.querySelectorAll("[data-lab-ui]").forEach((el) => el.remove());
  copy.querySelectorAll("[data-shape],[data-bg]").forEach((el) => {
    el.removeAttribute("data-shape");
    el.removeAttribute("data-bg");
  });
  copy.removeAttribute("class");
  copy.removeAttribute("role");
  copy.removeAttribute("aria-label");
  copy.setAttribute("width", String(STAGE_W));
  copy.setAttribute("height", String(STAGE_H));
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = LAB_KEYFRAMES.trim();
  copy.insertBefore(style, copy.firstChild);
  return copy.outerHTML;
}

/**
 * The Lab: start from a template or a blank canvas, add any of 40+ shapes, then change each one's shape, colours,
 * stroke, effects and looping animation. Mix colours, swap any colour across the scene, and copy it all as an
 * animated SVG. The work is kept in this browser between visits.
 */
export function LabStudio() {
  const [accent, setAccent] = useState(DEFAULT_HOME_ACCENT);
  // Built on the client only: shapes get random ids, which would differ from a server render.
  const [hist, setHist] = useState<History<LabScene> | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftTab>("templates");
  const [rightTab, setRightTab] = useState<RightTab>("shape");
  const [openColor, setOpenColor] = useState<string | null>(null);
  const [mixer, setMixer] = useState<MixerState>({ a: "#4f7cff", b: "#ff6b9d", t: 0.5, mode: "perceptual" });
  const [palette, setPaletteState] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [hologram, setHologram] = useState(true);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const added = useRef(0);

  useEffect(() => {
    setAccent(readHomeAccent());
    const saved = parseScene(readJson(SAVE_KEY));
    const first = LAB_TEMPLATES.find((t) => t.id === FIRST_TEMPLATE) ?? LAB_TEMPLATES[0];
    setHist(startHistory(saved ?? first.build()));
    const pal = readJson(PALETTE_KEY);
    if (Array.isArray(pal)) setPaletteState(pal.filter((c): c is string => typeof c === "string"));
    if (readJson(HOLOGRAM_KEY) === false) setHologram(false);
    return onHomeAccentChange(setAccent);
  }, []);

  const scene = hist?.present ?? null;

  // Keep the work between visits.
  useEffect(() => {
    if (!scene) return;
    const t = setTimeout(() => writeJson(SAVE_KEY, scene), 300);
    return () => clearTimeout(t);
  }, [scene]);

  const say = (text: string) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const apply = useCallback((fn: (s: LabScene) => LabScene, key?: string) => {
    setHist((h) => (h ? commit(h, fn(h.present), key ?? null) : h));
  }, []);

  const updateShape = useCallback(
    (id: string, part: Partial<LabShape>, key: string) =>
      apply((s) => ({ ...s, shapes: s.shapes.map((x) => (x.id === id ? { ...x, ...part } : x)) }), key),
    [apply]
  );

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setRightTab("shape");
  }, []);

  const setPalette = (next: string[]) => {
    setPaletteState(next);
    writeJson(PALETTE_KEY, next);
  };

  const pickTemplate = useCallback(
    (t: LabTemplate) => {
      apply(() => t.build());
      setSelectedId(null);
      setOpenColor(null);
      say(`${t.name} loaded · ⌘Z to go back`);
    },
    [apply]
  );

  const addShape = (item: LibraryItem) => {
    const n = added.current++;
    const color = NEW_COLORS[n % NEW_COLORS.length];
    const offset = (n % 6) * 24 - 60;
    const shape = makeShape(item.kind, {
      name: item.name,
      x: STAGE_W / 2 + offset,
      y: STAGE_H / 2 + offset,
      fill: { type: "solid", a: color, b: NEW_COLORS[(n + 2) % NEW_COLORS.length], angle: 90 },
      glowColor: color,
      ...item.part,
    });
    apply((s) => ({ ...s, shapes: [...s.shapes, shape] }));
    select(shape.id);
  };

  const removeShape = useCallback(
    (id: string) => {
      apply((s) => ({ ...s, shapes: s.shapes.filter((x) => x.id !== id) }));
      setSelectedId((cur) => (cur === id ? null : cur));
    },
    [apply]
  );

  const duplicateShape = useCallback(
    (id: string) => {
      const newIdValue = newId();
      apply((s) => {
        const i = s.shapes.findIndex((x) => x.id === id);
        if (i < 0) return s;
        const src = s.shapes[i];
        const copy = { ...src, id: newIdValue, name: `${src.name} copy`, x: src.x + 30, y: src.y + 30 };
        return { ...s, shapes: [...s.shapes.slice(0, i + 1), copy, ...s.shapes.slice(i + 1)] };
      });
      setSelectedId(newIdValue);
    },
    [apply]
  );

  const moveShape = (id: string, dir: 1 | -1) =>
    apply((s) => {
      const i = s.shapes.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= s.shapes.length) return s;
      const shapes = [...s.shapes];
      [shapes[i], shapes[j]] = [shapes[j], shapes[i]];
      return { ...s, shapes };
    });

  // Keyboard: undo/redo, delete, duplicate, nudge, deselect. Not while typing or on a slider.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.closest("input, textarea, select, [contenteditable]") || el.getAttribute("role") === "slider")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setHist((h) => (h ? (e.shiftKey ? redo(h) : undo(h)) : h));
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        setHist((h) => (h ? redo(h) : h));
        return;
      }
      if (!selectedId) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeShape(selectedId);
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateShape(selectedId);
      } else if (e.key === "Escape") {
        setSelectedId(null);
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        apply(
          (s) => ({ ...s, shapes: s.shapes.map((x) => (x.id === selectedId ? { ...x, x: x.x + dx, y: x.y + dy } : x)) }),
          `nudge:${selectedId}`
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, apply, removeShape, duplicateShape]);

  const selected = scene?.shapes.find((s) => s.id === selectedId) ?? null;

  const copySvg = async () => {
    if (!svgRef.current) return;
    if (await copyText(exportSvg(svgRef.current))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
      say("Animated SVG copied");
    }
  };

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const blob = new Blob([exportSvg(svgRef.current)], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kinetix-lab.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const iconButton =
    "flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-95 disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className="relative min-h-screen bg-[#120F16] text-zinc-100">
      <style>{LAB_KEYFRAMES}</style>
      {hologram && <HologramBackdrop />}
      <SiteHeader current="lab" accent={accent} wide />

      <main className="relative z-10 grid gap-4 px-4 pb-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-5 xl:grid-cols-[300px_minmax(0,1fr)_340px] xl:gap-0 xl:px-0 xl:pb-0">
        {/* Left: templates, shapes, layers */}
        <aside
          aria-label="Templates, shapes and layers"
          className={`order-3 rounded-[18px] border ${EDGE} ${SURFACE} lg:col-span-2 xl:order-none xl:col-span-1 xl:rounded-none xl:border-y-0 xl:border-l-0`}
        >
          <div className="flex flex-col p-3 xl:sticky xl:top-0 xl:h-[calc(100svh-76px)] xl:overflow-y-auto xl:px-4">
            <Segmented
              label="Library"
              layoutId="lab-left-tab"
              value={leftTab}
              onChange={setLeftTab}
              options={[
                { value: "templates", label: "Templates", icon: <LayoutTemplate className="h-3.5 w-3.5" /> },
                { value: "shapes", label: "Shapes", icon: <Shapes className="h-3.5 w-3.5" /> },
                { value: "layers", label: "Layers", icon: <Layers className="h-3.5 w-3.5" /> },
              ]}
            />
            <div className="pt-3">
              {!scene ? null : leftTab === "templates" ? (
                <TemplateGrid onPick={pickTemplate} />
              ) : leftTab === "shapes" ? (
                <ShapeGrid onAdd={addShape} />
              ) : (
                <LayerList
                  shapes={scene.shapes}
                  selectedId={selectedId}
                  onSelect={select}
                  onToggle={(id) => apply((s) => ({ ...s, shapes: s.shapes.map((x) => (x.id === id ? { ...x, hidden: !x.hidden } : x)) }))}
                  onMove={moveShape}
                  onDuplicate={duplicateShape}
                  onDelete={removeShape}
                />
              )}
            </div>
          </div>
        </aside>

        {/* Middle: the canvas */}
        <section aria-label="Canvas" className="order-1 min-w-0 xl:order-none xl:px-6 xl:py-5">
          <div className="mb-4">
            <LabModeTabs current="animation" />
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="mr-auto min-w-0">
              <h1 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-white">
                <Wand2 className="h-4 w-4" style={{ color: accent }} />
                Animation Lab
              </h1>
              <p className="text-[12px] text-zinc-500">
                {scene ? `${scene.shapes.length} shape${scene.shapes.length === 1 ? "" : "s"}` : "Loading…"}
                {selected && <> · editing <span className="text-zinc-300">{selected.name}</span></>}
              </p>
            </div>
            <div className="flex items-center gap-0.5 rounded-xl border border-white/[0.06] bg-[#18141d] p-0.5">
              <button
                type="button"
                className={`${iconButton} ${hologram ? "text-white" : ""}`}
                onClick={() => {
                  setHologram(!hologram);
                  writeJson(HOLOGRAM_KEY, !hologram);
                }}
                aria-pressed={hologram}
                aria-label="Hologram mountains behind the Lab"
                title={hologram ? "Hide the hologram mountains" : "Show the hologram mountains"}
              >
                <Mountain className="h-4 w-4" />
              </button>
              <button type="button" className={iconButton} onClick={() => setPaused(!paused)} aria-label={paused ? "Play" : "Pause"} title={paused ? "Play" : "Pause"}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              <button type="button" className={iconButton} disabled={!selected} onClick={() => selected && duplicateShape(selected.id)} aria-label="Duplicate shape" title="Duplicate (⌘D)">
                <Copy className="h-4 w-4" />
              </button>
              <button type="button" className={iconButton} disabled={!selected} onClick={() => selected && removeShape(selected.id)} aria-label="Delete shape" title="Delete (⌫)">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <button type="button" onClick={copySvg} className={`${SMALL_BUTTON} border border-white/[0.06]`}>
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Code2 className="h-3.5 w-3.5" />}
              Copy SVG
            </button>
            <button type="button" onClick={downloadSvg} className={`${SMALL_BUTTON} border border-white/[0.06]`} aria-label="Download SVG">
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
            </button>
          </div>

          <div className="relative overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#0b0b0f] shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]">
            {scene ? (
              <LabStage scene={scene} selected={selected} paused={paused} svgRef={svgRef} onSelect={select} onShapeChange={updateShape} />
            ) : (
              <div className="aspect-[16/10] w-full animate-pulse bg-white/[0.03]" />
            )}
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
            Click a shape to edit it. Drag to move, corners to resize (Shift keeps proportions), the blue dot to turn.
            Arrows nudge, ⌘D duplicates, ⌫ deletes, ⌘Z undoes.
          </p>
        </section>

        {/* Right: customize */}
        <aside
          aria-label="Customize"
          className={`order-2 rounded-[18px] border ${EDGE} ${SURFACE} xl:order-none xl:rounded-none xl:border-y-0 xl:border-r-0`}
        >
          <div className="flex flex-col p-3 xl:sticky xl:top-0 xl:h-[calc(100svh-76px)] xl:overflow-y-auto xl:px-4">
            <div className="flex items-center justify-between px-1 pb-3">
              <span className="text-[15px] font-semibold text-white">Customize</span>
              <span className="flex">
                <button type="button" className={iconButton} disabled={!hist?.past.length} onClick={() => setHist((h) => (h ? undo(h) : h))} aria-label="Undo" title="Undo (⌘Z)">
                  <Undo2 className="h-4 w-4" />
                </button>
                <button type="button" className={iconButton} disabled={!hist?.future.length} onClick={() => setHist((h) => (h ? redo(h) : h))} aria-label="Redo" title="Redo (⇧⌘Z)">
                  <Redo2 className="h-4 w-4" />
                </button>
              </span>
            </div>
            <Segmented
              label="Customize"
              layoutId="lab-right-tab"
              value={rightTab}
              onChange={(t) => {
                setRightTab(t);
                setOpenColor(null);
              }}
              options={[
                { value: "shape", label: "Shape", icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
                { value: "mixer", label: "Mixer", icon: <Blend className="h-3.5 w-3.5" /> },
                { value: "scene", label: "Scene", icon: <LayoutTemplate className="h-3.5 w-3.5" /> },
              ]}
            />
            <div className="pb-6 pt-4">
              {!scene ? null : rightTab === "shape" ? (
                selected ? (
                  <ShapeInspector
                    key={selected.id}
                    shape={selected}
                    openColor={openColor}
                    setOpenColor={setOpenColor}
                    onChange={(part, key) => updateShape(selected.id, part, key)}
                  />
                ) : (
                  <div className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
                    <p className="text-[13px] text-zinc-300">No shape picked</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
                      Click a shape on the canvas, or add one from Shapes.
                    </p>
                    <button type="button" onClick={() => setLeftTab("shapes")} className={`${SMALL_BUTTON} mx-auto mt-4`}>
                      <Shapes className="h-3.5 w-3.5" />
                      Browse shapes
                    </button>
                  </div>
                )
              ) : rightTab === "mixer" ? (
                <MixerPanel
                  mixer={mixer}
                  setMixer={setMixer}
                  palette={palette}
                  setPalette={setPalette}
                  openColor={openColor}
                  setOpenColor={setOpenColor}
                  hasShape={!!selected}
                  applyFill={(hex) => selected && updateShape(selected.id, { fill: { ...selected.fill, type: "solid", a: hex } }, `mixfill:${Math.random()}`)}
                  applyStroke={(hex) =>
                    selected &&
                    updateShape(selected.id, { stroke: hex, strokeWidth: selected.strokeWidth || 4 }, `mixstroke:${Math.random()}`)
                  }
                  applyGradient={(a, b) => selected && updateShape(selected.id, { fill: { ...selected.fill, type: "linear", a, b } }, `mixgrad:${Math.random()}`)}
                />
              ) : (
                <ScenePanel scene={scene} apply={apply} openColor={openColor} setOpenColor={setOpenColor} />
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
