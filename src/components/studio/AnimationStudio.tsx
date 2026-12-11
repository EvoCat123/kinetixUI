"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { KinetixShader } from "@/components/KinetixShader";
import { SiteHeader } from "@/components/SiteHeader";
import { AnimationGallery, isPlainClick } from "@/components/studio/AnimationGallery";
import { ColorPicker } from "@/components/studio/ColorPicker";
import { SliderCell, ToggleCell } from "@/components/studio/ControlCells";
import { animationIdFromPath, animationsPath } from "@/lib/animationRoutes";
import {
  ANIMATIONS,
  ANIMATION_MAP,
  COMMON_PARAMS,
  colorsChanged,
  defaultConfig,
  isNew,
  presetColors,
  toShaderValues,
  type ShaderConfig,
} from "@/lib/animations";
import { textOn } from "@/lib/color";
import { copyText } from "@/lib/copyText";
import { readFavorites, writeFavorites } from "@/lib/favorites";
import { buildAiPrompt, buildShaderComponent, buildShaderUsage } from "@/lib/shaderExport";
import { decodeShareState, encodeShareState } from "@/lib/shareState";
import { THEME_MAP, WAVE_THEMES, type ThemeId } from "@/lib/themes";

type CopyTarget = "code" | "ai" | "link" | "tab";
type CodeTab = "component" | "usage";

const initialConfigs = () =>
  Object.fromEntries(ANIMATIONS.map((a) => [a.id, defaultConfig(a)])) as Record<string, ShaderConfig>;

/**
 * The Animations section: a gallery of every animation (/animations/) and the editor for one
 * (/animations/<id>/). Both live in the section's layout, so switching between them keeps what was tuned and the
 * live canvases stay put. The URL is changed with history.pushState, which Next.js passes on to usePathname.
 */
export function AnimationStudio() {
  const router = useRouter();
  const routeId = animationIdFromPath(usePathname() ?? "");
  const inStudio = routeId !== null;
  // While the gallery is up, the hidden stage keeps the last animation, so it doesn't rebuild a shader for nothing.
  const [lastId, setLastId] = useState(routeId ?? ANIMATIONS[0].id);
  const activeId = routeId ?? lastId;
  const [configs, setConfigs] = useState(initialConfigs);
  const [slot, setSlot] = useState(1);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeTab, setCodeTab] = useState<CodeTab>("component");
  const [canFullscreen, setCanFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const anim = ANIMATION_MAP[activeId];
  const cfg = configs[activeId];
  const values = useMemo(() => toShaderValues(anim, cfg), [anim, cfg]);
  const isFavorite = favorites.includes(activeId);
  const accent = cfg.colors[1];
  const colorSlot = Math.min(slot, anim.colorLabels.length - 1);

  useEffect(() => {
    if (routeId) setLastId(routeId);
  }, [routeId]);

  useEffect(() => {
    document.title = inStudio ? `${anim.name} — kinetixUI` : "Animations — kinetixUI";
  }, [inStudio, anim.name]);

  // Open a shared look from the URL, and load hearts saved in this browser.
  useEffect(() => {
    const shared = decodeShareState(window.location.search);
    if (shared) {
      setConfigs((prev) => ({ ...prev, [shared.anim.id]: shared.config }));
      // Older links point at the gallery (/animations/?a=…): move to the animation's own page.
      if (animationIdFromPath(window.location.pathname) !== shared.anim.id) {
        router.replace(`/animations/${shared.anim.id}/${window.location.search}`, { scroll: false });
      }
    }
    setFavorites(readFavorites());
    setCanFullscreen(Boolean(document.fullscreenEnabled));
    return () => clearTimeout(copyTimer.current);
  }, [router]);

  /** Shows the gallery (null) or one animation, and puts it in the address bar. */
  const go = (id: string | null, how: "push" | "replace") => {
    const url = animationsPath(id, window.location.pathname);
    if (how === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  };

  const open = (id: string) => {
    go(id, "push");
    window.scrollTo({ top: 0 });
  };

  const backToGallery = () => {
    go(null, "push");
    window.scrollTo({ top: 0 });
  };

  const step = (dir: 1 | -1) => {
    const i = ANIMATIONS.findIndex((a) => a.id === activeId);
    go(ANIMATIONS[(i + dir + ANIMATIONS.length) % ANIMATIONS.length].id, "replace");
  };

  const update = (patch: Partial<ShaderConfig>) =>
    setConfigs((prev) => ({ ...prev, [activeId]: { ...prev[activeId], ...patch } }));

  const setParam = (key: string, value: number) =>
    setConfigs((prev) => ({
      ...prev,
      [activeId]: { ...prev[activeId], params: { ...prev[activeId].params, [key]: value } },
    }));

  /** Colour slot i of [bg, ...colors]. */
  const setSwatch = (i: number, hex: string) =>
    setConfigs((prev) => {
      const c = prev[activeId];
      if (i === 0) return { ...prev, [activeId]: { ...c, bg: hex } };
      const colors = [...c.colors];
      colors[i - 1] = hex;
      return { ...prev, [activeId]: { ...c, colors } };
    });

  const applyTheme = (theme: ThemeId) => update({ theme, ...presetColors(anim, theme) });

  /** Motion back to defaults; colours stay. */
  const resetMotion = () =>
    setConfigs((prev) => {
      const d = defaultConfig(anim);
      const c = prev[activeId];
      return { ...prev, [activeId]: { ...d, theme: c.theme, bg: c.bg, colors: c.colors } };
    });
  const defaults = defaultConfig(anim);
  const motionIsDefault =
    JSON.stringify(cfg.params) === JSON.stringify(defaults.params) &&
    cfg.mouse === defaults.mouse &&
    cfg.grain === defaults.grain &&
    cfg.autopilot === defaults.autopilot &&
    cfg.paused === defaults.paused;

  const flash = (target: CopyTarget) => {
    clearTimeout(copyTimer.current);
    setCopied(target);
    copyTimer.current = setTimeout(() => setCopied(null), 1800);
  };

  const copy = async (target: CopyTarget) => {
    let text = "";
    if (target === "code") text = buildShaderComponent(anim, cfg);
    else if (target === "ai") text = buildAiPrompt(anim, cfg);
    else if (target === "link") {
      const url = new URL(window.location.href);
      url.pathname = animationsPath(anim.id, url.pathname);
      url.search = `?${encodeShareState(anim, cfg)}`;
      url.hash = "";
      text = url.toString();
    } else text = codeTab === "component" ? buildShaderComponent(anim, cfg) : buildShaderUsage(anim, cfg);
    if (await copyText(text)) flash(target);
  };

  const toggleFavorite = () => {
    setFavorites((prev) => {
      const next = prev.includes(activeId) ? prev.filter((x) => x !== activeId) : [...prev, activeId];
      writeFavorites(next);
      return next;
    });
  };

  const openCode = () => {
    setCodeOpen(true);
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      codeRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  };

  const fullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  // The code panel is built from a lagging copy of the config, so sliders stay smooth while it's open.
  const deferredCfg = useDeferredValue(cfg);
  const code = useMemo(() => {
    if (!codeOpen) return "";
    return codeTab === "component" ? buildShaderComponent(anim, deferredCfg) : buildShaderUsage(anim, deferredCfg);
  }, [codeOpen, codeTab, anim, deferredCfg]);

  const themeIsCustom = colorsChanged(anim, cfg);
  const fileName = `${anim.componentName}.tsx`;
  const swatches = [cfg.bg, ...cfg.colors];

  return (
    <div className="relative min-h-screen bg-[#09090B] text-zinc-100">
      <div
        className="pointer-events-none fixed right-0 top-0 h-[420px] w-[520px] kinetix-dots opacity-40"
        style={{
          maskImage: "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
        }}
      />

      <SiteHeader current="animations" accent={accent} />

      <main className="relative z-10 mx-auto max-w-[1320px] px-4 pb-20 pt-2 sm:px-8 sm:pt-6">
        {/* Gallery. Hidden, not removed, while an animation is open, so its canvases don't get rebuilt. */}
        <div hidden={inStudio}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 text-xs text-zinc-300">
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-black">New</span>
                <span>{ANIMATIONS.length} GPU shaders · live tuning</span>
              </div>
              <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[46px]">
                Animations
              </h1>
            </div>
            <p className="max-w-sm text-[13.5px] leading-relaxed text-zinc-400 sm:pb-1 sm:text-right">
              Open one to shape every colour and its motion, then copy a component that works the moment you paste
              it.
            </p>
          </div>

          <div className="mt-6 lg:mt-8">
            <AnimationGallery animations={ANIMATIONS} configs={configs} onOpen={open} />
          </div>
        </div>

        {/* One animation's editor */}
        <div hidden={!inStudio}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link
              href="/animations/"
              prefetch={false}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                backToGallery();
              }}
              className="-ml-1.5 mb-3 inline-flex h-8 items-center gap-1 rounded-lg pl-1 pr-2.5 text-[12.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-[0.97]"
            >
              <ChevronLeft className="h-4 w-4" />
              All animations
            </Link>
            <div className="mb-2 flex items-center gap-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">{anim.category}</span>
              {isNew(anim) && (
                <span className="rounded-[6px] bg-[#3a2a6e]/90 px-1.5 py-[2px] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#cbbaff]">
                  New
                </span>
              )}
            </div>
            <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[46px]">
              {anim.name}
            </h1>
          </div>
          <p className="max-w-sm text-[13.5px] leading-relaxed text-zinc-400 sm:pb-1 sm:text-right">
            {anim.description}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_392px] lg:gap-5">
          {/* Stage + actions. Sticks to the top so the preview stays in view while tuning. */}
          <div className="sticky top-0 z-20 -mx-4 bg-[#09090B]/85 px-4 pb-3 pt-2 backdrop-blur-md sm:-mx-8 sm:px-8 lg:top-5 lg:mx-0 lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div
              ref={stageRef}
              className="group/stage relative h-[min(68vw,44svh)] overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0B0B0F] shadow-[0_30px_110px_rgba(0,0,0,0.85)] sm:h-[min(56vw,46svh)] lg:h-auto lg:aspect-[16/10] [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
            >
              <KinetixShader frag={anim.frag} values={values} className="absolute inset-0" />

              {/* Top right: heart + fullscreen */}
              <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5 sm:right-3.5 sm:top-3.5">
                <HeartButton active={isFavorite} onClick={toggleFavorite} />
                {canFullscreen && (
                  <button
                    type="button"
                    onClick={fullscreen}
                    aria-label="Full screen"
                    className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/35 text-zinc-200 backdrop-blur-md transition-colors hover:bg-black/55 hover:text-white active:scale-95 sm:flex"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Bottom: previous / name / next */}
              <div className="absolute inset-x-0 bottom-2.5 flex justify-center sm:bottom-3.5">
                <div className="flex items-center gap-0.5 rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous animation"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <motion.span
                      key={anim.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex min-w-[11rem] items-baseline justify-center gap-2 px-1 text-[12.5px] font-medium text-white"
                    >
                      {anim.name}
                      <span className="font-mono text-[10.5px] font-normal text-zinc-400">
                        {ANIMATIONS.indexOf(anim) + 1}/{ANIMATIONS.length}
                      </span>
                    </motion.span>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next animation"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-2.5 grid grid-cols-[1.35fr_1fr_1fr_auto] gap-2 lg:mt-3">
              <button
                type="button"
                onClick={() => copy("code")}
                className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
                style={{ backgroundColor: accent, color: textOn(accent) }}
              >
                {copied === "code" ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
                <span className="truncate">
                  {copied === "code" ? "Copied" : <>Copy<span className="hidden sm:inline"> component</span></>}
                </span>
              </button>
              <ActionButton
                onClick={() => copy("ai")}
                done={copied === "ai"}
                icon={<Sparkles className="h-4 w-4 shrink-0" />}
                label="Copy for AI"
                short="AI"
              />
              <ActionButton
                onClick={() => copy("link")}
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
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            {/* Presets */}
            <section
              aria-label="Presets"
              className="overflow-hidden rounded-[18px] border border-white/[0.07] bg-[#121115]"
            >
              <div className="flex h-10 items-center justify-center border-b border-white/[0.07] px-3">
                <span className="font-mono text-[11px] text-zinc-400">Presets</span>
              </div>

              <div className="space-y-1 p-2">
                {WAVE_THEMES.map((theme) => {
                  const active = cfg.theme === theme.id;
                  const rowColors = active ? cfg.colors : presetColors(anim, theme.id).colors;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => applyTheme(theme.id)}
                      aria-pressed={active}
                      className={`relative flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors active:scale-[0.99] ${
                        active ? "text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="animations-active-preset"
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.08]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-3">
                        <span className="flex items-center -space-x-1">
                          {rowColors.map((hex, i) => (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 rounded-full ring-1 ring-black/60"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        <span className="text-[13px] font-medium">{theme.name}</span>
                      </span>
                      <span className="relative z-10 whitespace-nowrap font-mono text-[11px] text-zinc-500">
                        {active && themeIsCustom ? "edited" : rowColors[1]}
                      </span>
                    </button>
                  );
                })}
              </div>

            </section>

            {/* Colours: every colour the animation draws with, and a picker for the chosen one */}
            <section
              aria-label={`${anim.name} colours`}
              className="rounded-[18px] border border-white/[0.07] bg-[#121115] p-3"
            >
              <div className="flex items-center justify-between pb-2.5 pl-0.5">
                <span className="flex items-center gap-2 text-[12px] font-medium text-zinc-400">
                  <Palette className="h-3.5 w-3.5" />
                  <span>
                    Colours <span className="text-zinc-600">·</span>{" "}
                    <span className="text-zinc-200">{THEME_MAP[cfg.theme].name}</span>
                    {themeIsCustom && <span className="text-zinc-500"> (edited)</span>}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => applyTheme(cfg.theme)}
                  disabled={!themeIsCustom}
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
                style={{ gridTemplateColumns: `repeat(${anim.colorLabels.length}, minmax(0, 1fr))` }}
              >
                {anim.colorLabels.map((label, i) => {
                  const on = i === colorSlot;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSlot(i)}
                      aria-pressed={on}
                      title={`${label} ${swatches[i]}`}
                      className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-0.5 pb-2 pt-1.5 outline-none sm:px-1.5 transition-colors focus-visible:ring-2 focus-visible:ring-white/40 active:scale-[0.97] ${
                        on
                          ? "border-white/25 bg-white/[0.08]"
                          : "border-white/[0.06] bg-black/30 hover:border-white/15 hover:bg-white/[0.03]"
                      }`}
                    >
                      <span
                        className="h-7 w-[calc(100%-4px)] rounded-lg ring-1 ring-inset ring-white/15 sm:w-full"
                        style={{ backgroundColor: swatches[i] }}
                      />
                      <span
                        className={`max-w-full truncate font-mono text-[9px] uppercase sm:text-[9.5px] sm:tracking-wide ${
                          on ? "text-white" : "text-zinc-400"
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <ColorPicker
                className="mt-3.5"
                label={anim.colorLabels[colorSlot]}
                value={swatches[colorSlot]}
                onChange={(hex) => setSwatch(colorSlot, hex)}
              />
            </section>

            {/* Motion */}
            <section
              aria-label={`${anim.name} controls`}
              className="rounded-[18px] border border-white/[0.07] bg-[#121115] p-2"
            >
              <div className="flex items-center justify-between px-1.5 pb-2 pt-1">
                <span className="flex items-center gap-2 text-[12px] font-medium text-zinc-400">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>
                    Tune <span className="text-zinc-200">{anim.name}</span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={resetMotion}
                  disabled={motionIsDefault}
                  className="flex h-7 items-center gap-1.5 rounded-lg px-2 text-[11.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white disabled:pointer-events-none disabled:opacity-35"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {anim.params.map((p) => (
                  <SliderCell
                    key={p.key}
                    label={p.label}
                    value={cfg.params[p.key] ?? p.default}
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    defaultValue={p.default}
                    onChange={(v) => setParam(p.key, v)}
                  />
                ))}

                <SliderCell
                  label={COMMON_PARAMS.mouse.label}
                  min={COMMON_PARAMS.mouse.min}
                  max={COMMON_PARAMS.mouse.max}
                  step={COMMON_PARAMS.mouse.step}
                  value={cfg.mouse}
                  defaultValue={COMMON_PARAMS.mouse.default}
                  onChange={(v) => update({ mouse: v })}
                />
                <SliderCell
                  label={COMMON_PARAMS.grain.label}
                  min={COMMON_PARAMS.grain.min}
                  max={COMMON_PARAMS.grain.max}
                  step={COMMON_PARAMS.grain.step}
                  value={cfg.grain}
                  defaultValue={COMMON_PARAMS.grain.default}
                  onChange={(v) => update({ grain: v })}
                />
                <ToggleCell label="Auto cursor" checked={cfg.autopilot} onChange={(v) => update({ autopilot: v })} />
                <ToggleCell label="Pause" checked={cfg.paused} onChange={(v) => update({ paused: v })} />
              </div>

              <p className="px-1.5 pb-1 pt-2.5 text-[11px] leading-relaxed text-zinc-500">
                Drag a bar to change it, double-click to reset. Auto cursor keeps the effect moving while your pointer
                is away.
              </p>
            </section>
          </div>
        </div>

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
                <div className="mt-5 overflow-hidden rounded-[18px] border border-white/[0.09] bg-[#0f0e12]">
                  <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-2.5 py-1.5">
                    <div role="tablist" aria-label="Code files" className="flex items-center gap-1">
                      {(
                        [
                          ["component", fileName],
                          ["usage", "Hero.tsx"],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={codeTab === id}
                          onClick={() => setCodeTab(id)}
                          className={`min-h-[36px] whitespace-nowrap rounded-lg px-2.5 font-mono text-[11px] transition-colors active:scale-[0.97] ${
                            codeTab === id
                              ? "bg-white/[0.1] text-white"
                              : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => copy("tab")}
                      className="flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white active:scale-[0.97]"
                    >
                      {copied === "tab" ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied === "tab" ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <pre
                    data-code-tab={codeTab}
                    className="max-h-[480px] overflow-auto px-4 py-4 font-mono text-[11.5px] leading-[1.7] text-zinc-300 sm:px-5 sm:text-[12px]"
                  >
                    {code}
                  </pre>
                  <div className="border-t border-white/[0.07] px-4 py-2.5 font-mono text-[10.5px] text-zinc-500">
                    Needs only React · WebGL1 &amp; WebGL2 · works in Next.js and Vite
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
        </div>
      </main>
    </div>
  );
}

function HeartButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? "Remove heart" : "Heart this animation"}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/35 backdrop-blur-md transition-colors hover:bg-black/55 active:scale-95"
    >
      <motion.span
        key={active ? "on" : "off"}
        initial={active ? { scale: 0.4 } : false}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 14 }}
        className="flex"
      >
        <Heart className={`h-4 w-4 ${active ? "fill-rose-500 text-rose-500" : "text-zinc-200"}`} />
      </motion.span>
    </button>
  );
}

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
