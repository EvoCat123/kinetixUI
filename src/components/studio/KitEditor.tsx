"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Heart,
  Link2,
  Maximize2,
  Minimize2,
  Palette,
  RotateCcw,
  Sparkles,
  SwatchBook,
  Volume2,
} from "lucide-react";
import { KIT_REGISTRY } from "@/components/kitRegistry";
import { Rating } from "@/components/Rating";
import { isPlainClick } from "@/components/studio/AnimationGallery";
import { ColorPicker } from "@/components/studio/ColorPicker";
import { kitPath } from "@/lib/animationRoutes";
import { textOn } from "@/lib/color";
import { copyText } from "@/lib/copyText";
import { exitNativeFullscreen, fullscreenElement, requestNativeFullscreen } from "@/lib/fullscreen";
import { KIT_DEMOS, kitDemo, kitSectionOf } from "@/lib/kit";
import {
  KIT_PRESETS,
  decodeKitColors,
  encodeKitColors,
  kitColorLabel,
  kitPresetColors,
  type KitLook,
  type KitPresetId,
} from "@/lib/kitColors";
import { buildKitAiPrompt, buildKitComponent } from "@/lib/kitExport";
import { loadKitSource } from "@/lib/kitSources";
import { THEME_MAP } from "@/lib/themes";

const SURFACE = "bg-[#18141d]";
const EDGE = "border-[#a78bfa]/[0.1]";

type CopyTarget = "code" | "ai" | "link" | "tab";
type FullscreenMode = "off" | "native" | "overlay";

interface KitEditorProps {
  id: string;
  /** False while another page is up: the component is taken down, freeing its canvases. */
  shown: boolean;
  /** What was picked here before; null for the component as it comes. */
  look: KitLook | null;
  onLook: (id: string, look: KitLook) => void;
  /** The homepage colour, for the Copy button. */
  accent: string;
  favorite: boolean;
  onToggleFavorite: () => void;
  /** Opens another component (or, with null, the gallery). */
  onOpen: (id: string | null) => void;
  /** The page's own full screen is on (where the browser's isn't allowed): the page must sit above the header. */
  onOverlay: (on: boolean) => void;
}

/**
 * One interactive component's page (/components/<id>/), laid out like an animation's: the live component, the copy
 * buttons under it, then its colours and presets. What's copied carries the colours picked here.
 */
export function KitEditor({
  id,
  shown,
  look,
  onLook,
  accent,
  favorite,
  onToggleFavorite,
  onOpen,
  onOverlay,
}: KitEditorProps) {
  const demo = kitDemo(id);
  const section = kitSectionOf(demo);
  const { Component, colors: defaults } = KIT_REGISTRY[id];
  const preset = look?.preset ?? "original";
  const colors = look?.colors ?? defaults;
  const presetColors = kitPresetColors(demo.componentName, defaults, preset);
  const edited = Object.keys(defaults).some((k) => colors[k] !== presetColors[k]);
  const index = KIT_DEMOS.findIndex((d) => d.id === id);

  const [run, setRun] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState<FullscreenMode>("off");
  const stageRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const source = useKitSource(demo.componentName, shown);
  // The component starts over on every colour change, so while a colour is dragged it follows a few times a second.
  const throttled = useThrottled(useMemo(() => ({ id, colors }), [id, colors]), 140);
  // A new component gets its own colours at once.
  const stageColors = throttled.id === id ? throttled.colors : colors;

  // Another component: close the picker and the code, start fresh.
  const [shownId, setShownId] = useState(id);
  if (shownId !== id) {
    setShownId(id);
    setSlot(null);
    setCodeOpen(false);
    setRun(0);
  }

  // A shared link's colours (?colors=1b1526-f1e6cc-…), once, when the page opens on it.
  const readLink = useRef(false);
  useEffect(() => {
    if (readLink.current || !shown) return;
    readLink.current = true;
    const shared = decodeKitColors(defaults, new URLSearchParams(window.location.search).get("colors"));
    if (shared) onLook(id, { preset: "original", colors: shared });
  }, [shown, defaults, id, onLook]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  // Follow the browser's full screen, which Esc or the browser's own controls can end.
  useEffect(() => {
    const sync = () => {
      const on = fullscreenElement() !== null && fullscreenElement() === stageRef.current;
      setFullscreen((prev) => (on ? "native" : prev === "native" ? "off" : prev));
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  // The page's own full screen: Esc ends it, and the page under it doesn't scroll.
  useEffect(() => {
    if (fullscreen !== "overlay") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen("off");
    };
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  useEffect(() => onOverlay(fullscreen === "overlay"), [fullscreen, onOverlay]);

  // Leaving the page leaves full screen.
  useEffect(() => {
    if (shown) return;
    if (fullscreenElement()) exitNativeFullscreen();
    setFullscreen("off");
  }, [shown]);

  const setColor = (key: string, hex: string) => onLook(id, { preset, colors: { ...colors, [key]: hex } });
  const applyPreset = (p: KitPresetId) =>
    onLook(id, { preset: p, colors: kitPresetColors(demo.componentName, defaults, p) });

  const file = useMemo(
    () =>
      source.text
        ? buildKitComponent(source.text.component, source.text.runtime, {
            componentName: demo.componentName,
            values: colors,
          })
        : null,
    [source.text, demo.componentName, colors]
  );

  const copy = async (target: CopyTarget) => {
    let text = "";
    if (target === "link") {
      const url = new URL(window.location.href);
      url.pathname = kitPath(id, url.pathname);
      url.search = edited || preset !== "original" ? `?colors=${encodeKitColors(defaults, colors)}` : "";
      url.hash = "";
      text = url.toString();
    } else {
      let code = file;
      if (!code) {
        const loaded = await source.load();
        if (!loaded) return;
        code = buildKitComponent(loaded.component, loaded.runtime, { componentName: demo.componentName, values: colors });
      }
      text = target === "ai" ? buildKitAiPrompt(demo, section, code) : code;
    }
    if (await copyText(text)) {
      clearTimeout(copyTimer.current);
      setCopied(target);
      copyTimer.current = setTimeout(() => setCopied(null), 1800);
    }
  };

  const openCode = () => {
    setCodeOpen(true);
    void source.load();
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      codeRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  };

  const enterFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    setFullscreen((await requestNativeFullscreen(el)) ? "native" : "overlay");
  };
  const exitFullscreen = () => {
    if (fullscreen === "native") exitNativeFullscreen();
    setFullscreen("off");
  };

  const step = (dir: 1 | -1) => onOpen(KIT_DEMOS[(index + dir + KIT_DEMOS.length) % KIT_DEMOS.length].id);

  return (
    <div className="mx-auto max-w-[1040px] px-4 pb-20 pt-2 sm:px-8 sm:pt-6 xl:px-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/components/"
            prefetch={false}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onOpen(null);
            }}
            className="-ml-1.5 mb-3 inline-flex h-8 items-center gap-1 rounded-lg pl-1 pr-2.5 text-[12.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-[0.97] xl:hidden"
          >
            <ChevronLeft className="h-4 w-4" />
            All components
          </Link>
          <div className="mb-2 flex items-center gap-3">
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">{section.kind}</span>
            <Rating id={id} />
          </div>
          <h1 className="flex items-center gap-3 text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
            {demo.name}
            {demo.sound && <Volume2 className="h-5 w-5 shrink-0 text-zinc-500" aria-label="Plays sound" />}
          </h1>
        </div>
        <p className="max-w-sm text-[13.5px] leading-relaxed text-zinc-400 sm:pb-1 sm:text-right lg:max-w-[17rem] xl:max-w-xs">
          {demo.description}
        </p>
      </div>

      {/* Above the component, so nothing covers it: previous / name / next, then reset, heart and full screen. */}
      <div className="mt-6 flex items-center justify-between gap-2 lg:mt-7">
        <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.04] p-1">
          <button type="button" onClick={() => step(-1)} aria-label="Previous component" className={ROUND_SM}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <motion.span
            key={id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex items-baseline justify-center gap-2 px-1 text-[12.5px] font-medium text-white sm:min-w-[11rem]"
          >
            <span className="hidden sm:inline">{demo.name}</span>
            <span className="font-mono text-[10.5px] font-normal text-zinc-400">
              {index + 1}/{KIT_DEMOS.length}
            </span>
          </motion.span>
          <button type="button" onClick={() => step(1)} aria-label="Next component" className={ROUND_SM}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          {demo.resettable && (
            <button type="button" onClick={() => setRun((n) => n + 1)} aria-label="Start over" title="Start over" className={ROUND}>
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-pressed={favorite}
            aria-label={favorite ? "Remove heart" : "Heart this component"}
            className={ROUND}
          >
            <motion.span
              key={favorite ? "on" : "off"}
              initial={favorite ? { scale: 0.4 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 520, damping: 14 }}
              className="flex"
            >
              <Heart className={`h-4 w-4 ${favorite ? "fill-rose-500 text-rose-500" : ""}`} />
            </motion.span>
          </button>
          <button type="button" onClick={() => void enterFullscreen()} aria-label="Full screen" title="Full screen" className={ROUND}>
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* The component, live. */}
      <div className="relative mt-2.5 h-[min(118vw,440px)] sm:h-[480px] lg:h-[clamp(440px,calc(100svh-330px),600px)]">
        <div
          ref={stageRef}
          data-edge="box"
          role={fullscreen === "overlay" ? "dialog" : undefined}
          aria-modal={fullscreen === "overlay" ? true : undefined}
          aria-label={fullscreen === "overlay" ? `${demo.name}, full screen` : undefined}
          className={`overflow-hidden bg-[#0c0a10] [&:fullscreen]:rounded-none [&:fullscreen]:border-0 ${
            fullscreen === "overlay"
              ? "fixed inset-0 z-[70] rounded-none"
              : "absolute inset-0 rounded-[20px] border border-[#a78bfa]/[0.12] shadow-[0_30px_110px_rgba(0,0,0,0.85)]"
          }`}
        >
          <div key={`${id}-${run}`} className="absolute inset-0">
            {shown && <Component colors={stageColors} />}
          </div>
          {fullscreen !== "off" && (
            <button
              type="button"
              onClick={exitFullscreen}
              aria-label="Exit full screen (Esc)"
              className="absolute right-3.5 top-3.5 z-[2] flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/45 pl-3 pr-3.5 text-[12.5px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/65 active:scale-95"
            >
              <Minimize2 className="h-4 w-4" />
              Exit <span className="font-mono text-[11px] font-normal text-zinc-400">(Esc)</span>
            </button>
          )}
        </div>
      </div>

      {/* Copy */}
      <div className="mt-2.5 grid grid-cols-[1.35fr_1fr_1fr_auto] gap-2 lg:mt-3">
        <button
          type="button"
          onClick={() => void copy("code")}
          onPointerEnter={() => void source.load()}
          className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
          style={{ backgroundColor: accent, color: textOn(accent) }}
        >
          {copied === "code" ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
          <span className="truncate">
            {copied === "code" ? "Copied" : <>Copy<span className="hidden sm:inline"> component</span></>}
          </span>
        </button>
        <ActionButton
          onClick={() => void copy("ai")}
          done={copied === "ai"}
          icon={<Sparkles className="h-4 w-4 shrink-0" />}
          label="Copy for AI"
          short="AI"
        />
        <ActionButton
          onClick={() => void copy("link")}
          done={copied === "link"}
          icon={<Link2 className="h-4 w-4 shrink-0" />}
          label="Copy link"
          short="Link"
        />
        <button
          type="button"
          onClick={() => (codeOpen ? setCodeOpen(false) : openCode())}
          aria-expanded={codeOpen}
          aria-label={codeOpen ? "Hide code" : "View code"}
          className={`flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border px-3 text-[13px] transition-colors active:scale-[0.98] ${
            codeOpen
              ? "border-white/20 bg-white/[0.1] text-white"
              : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/20 hover:text-white"
          }`}
        >
          <Code2 className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{codeOpen ? "Hide code" : "View code"}</span>
        </button>
      </div>

      {/* Colours: every colour it draws with. Clicking one opens a picker for it; clicking it again closes it. */}
      <section
        aria-label={`${demo.name} colours`}
        data-edge="box"
        onKeyDown={(e) => {
          if (e.key !== "Escape" || slot === null || (e.target as HTMLElement).tagName === "INPUT") return;
          document.getElementById(`kit-colour-${slot}`)?.focus();
          setSlot(null);
        }}
        className={`relative mt-3 rounded-[18px] border ${EDGE} ${SURFACE} p-3 sm:p-4 lg:mt-5`}
      >
        <div className="flex items-center justify-between pb-3 pl-0.5">
          <span className="flex items-center gap-2 text-[12px] font-medium text-zinc-400">
            <Palette className="h-3.5 w-3.5" />
            <span>
              Colours <span className="text-zinc-600">·</span>{" "}
              <span className="text-zinc-200">{KIT_PRESETS.find((p) => p.id === preset)?.name}</span>
              {edited && <span className="text-zinc-500"> (edited)</span>}
            </span>
          </span>
          <button
            type="button"
            onClick={() => applyPreset(preset)}
            disabled={!edited}
            title="Back to the preset's colours"
            className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-35"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div
          aria-label="Colour to change"
          className="grid gap-1.5"
          style={{ gridTemplateColumns: `repeat(${Object.keys(defaults).length}, minmax(0, 1fr))` }}
        >
          {Object.keys(defaults).map((key) => {
            const on = key === slot;
            return (
              <button
                key={key}
                id={`kit-colour-${key}`}
                type="button"
                onClick={() => setSlot(on ? null : key)}
                aria-expanded={on}
                aria-controls="kit-colour-editor"
                title={`${on ? "Close" : "Change"} ${kitColorLabel(key)} ${colors[key]}`}
                className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-0.5 pb-2 pt-1.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40 active:scale-[0.97] sm:px-1.5 ${
                  on ? "border-white/25 bg-white/[0.08]" : "border-white/[0.06] bg-black/30 hover:border-white/15 hover:bg-white/[0.03]"
                }`}
              >
                <span
                  className="h-7 w-[calc(100%-4px)] rounded-lg ring-1 ring-inset ring-white/15 sm:w-full"
                  style={{ backgroundColor: colors[key] }}
                />
                <span
                  className={`max-w-full truncate font-mono text-[9px] uppercase sm:text-[9.5px] sm:tracking-wide ${
                    on ? "text-white" : "text-zinc-400"
                  }`}
                >
                  {kitColorLabel(key)}
                </span>
              </button>
            );
          })}
        </div>

        <AnimatePresence initial={false}>
          {slot !== null && (
            <motion.div
              id="kit-colour-editor"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="-mx-3 -mb-3 overflow-hidden px-3 pb-3 sm:-mx-4 sm:-mb-4 sm:px-4 sm:pb-4"
            >
              <ColorPicker
                wide
                className="mt-4"
                label={kitColorLabel(slot)}
                value={colors[slot]}
                onChange={(hex) => setColor(slot, hex)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Presets: the component's own colours, or one of the site's themes. */}
      <section aria-label="Presets" data-edge="box" className={`relative mt-4 rounded-[18px] border ${EDGE} ${SURFACE} lg:mt-5`}>
        <div className="flex h-11 items-center gap-2 px-3.5 text-[12px] font-medium text-zinc-400">
          <SwatchBook className="h-3.5 w-3.5" />
          Presets
        </div>
        <div className="grid gap-1 px-2 pb-2 md:grid-cols-2 md:gap-x-2">
          {KIT_PRESETS.map((p) => {
            const active = preset === p.id;
            const row = active ? colors : kitPresetColors(demo.componentName, defaults, p.id);
            const dots = p.id === "original" ? Object.values(row).slice(0, 4) : [...THEME_MAP[p.id].colors];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                aria-pressed={active}
                className={`relative flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors active:scale-[0.99] ${
                  active ? "text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="kit-active-preset"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-[#a78bfa]/[0.14] bg-white/[0.07]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <span className="flex items-center -space-x-1">
                    {dots.map((hex, i) => (
                      <span key={i} className="h-3.5 w-3.5 rounded-full ring-1 ring-black/60" style={{ backgroundColor: hex }} />
                    ))}
                  </span>
                  <span className="text-[13px] font-medium">{p.name}</span>
                </span>
                <span className="relative z-10 whitespace-nowrap font-mono text-[11px] text-zinc-500">
                  {active && edited ? "edited" : p.id === "original" ? "as it comes" : THEME_MAP[p.id].colors[1]}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Code */}
      <div ref={codeRef} className="scroll-mt-4">
        <AnimatePresence initial={false}>
          {codeOpen && (
            <motion.section
              aria-label="Code"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className={`mt-5 overflow-hidden rounded-[18px] border ${EDGE} bg-[#0f0d12]`}>
                <div className={`flex items-center justify-between gap-2 border-b ${EDGE} px-2.5 py-1.5`}>
                  <span className="min-h-[36px] rounded-lg bg-white/[0.1] px-2.5 font-mono text-[11px] leading-[36px] text-white">
                    {demo.componentName}.tsx
                  </span>
                  <button
                    type="button"
                    onClick={() => void copy("tab")}
                    className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white active:scale-[0.97]"
                  >
                    {copied === "tab" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied === "tab" ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="max-h-[480px] overflow-auto px-4 py-4 font-mono text-[11.5px] leading-[1.7] text-zinc-300 sm:px-5 sm:text-[12px]">
                  {file ?? (source.failed ? "Couldn't load the code. Try again in a moment." : "Loading…")}
                </pre>
                <div className={`border-t ${EDGE} px-4 py-2.5 font-mono text-[10.5px] text-zinc-500`}>
                  Needs only React · one file · works in Next.js and Vite
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const ROUND =
  "flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-95";
const ROUND_SM =
  "flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white active:scale-95";

function ActionButton({
  onClick,
  done,
  icon,
  label,
  short,
}: {
  onClick: () => void;
  done: boolean;
  icon: ReactNode;
  label: string;
  short: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={done ? "Copied" : label}
      className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-[13px] text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
    >
      {done ? <Check className="h-4 w-4 shrink-0 text-emerald-400" /> : icon}
      <span className="truncate">
        {done ? "Copied" : <><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></>}
      </span>
    </button>
  );
}

/**
 * The component's file and the runtime, fetched a moment after the page opens so a click can copy straight away:
 * some browsers only allow clipboard writes right after the click.
 */
function useKitSource(componentName: string, shown: boolean) {
  const [text, setText] = useState<{ component: string; runtime: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = useRef<{ name: string; promise: Promise<{ component: string; runtime: string } | null> } | null>(null);

  const load = () => {
    if (pending.current?.name !== componentName) {
      const name = componentName;
      setText(null);
      setFailed(false);
      pending.current = {
        name,
        promise: loadKitSource(name)
          .then((src) => {
            if (pending.current?.name === name) setText(src);
            return src;
          })
          .catch((err) => {
            console.warn(err);
            if (pending.current?.name === name) {
              pending.current = null;
              setFailed(true);
            }
            return null;
          }),
      };
    }
    return pending.current.promise;
  };

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(load, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [componentName, shown]);

  return { text: pending.current?.name === componentName ? text : null, failed, load };
}

/** `value`, changing at most once every `ms` (the last change always lands). */
function useThrottled<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    const wait = last.current + ms - Date.now();
    if (wait <= 0) {
      last.current = Date.now();
      setOut(value);
      return;
    }
    const timer = setTimeout(() => {
      last.current = Date.now();
      setOut(value);
    }, wait);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return out;
}
