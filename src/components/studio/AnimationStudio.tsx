"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import dynamic from "next/dynamic";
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
  LayoutGrid,
  Link2,
  Maximize2,
  Minimize2,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  SwatchBook,
  X,
} from "lucide-react";
import { KinetixShader } from "@/components/KinetixShader";
import { SiteHeader } from "@/components/SiteHeader";
import { AnimationGallery, isPlainClick } from "@/components/studio/AnimationGallery";
import { ColorPicker } from "@/components/studio/ColorPicker";
import { SliderCell, ToggleCell } from "@/components/studio/ControlCells";
import { SearchField } from "@/components/studio/SearchField";
import { animationIdFromPath, animationsPath, isOldGalleryPath, kitIdFromPath, kitPath } from "@/lib/animationRoutes";
import { searchAnimations } from "@/lib/animationSearch";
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
import { useEdgeGlow } from "@/lib/edgeGlow";
import { readFavorites, writeFavorites } from "@/lib/favorites";
import { KIT_DEMOS, KIT_SEARCH_ITEMS } from "@/lib/kit";
import type { KitLook } from "@/lib/kitColors";
import { exitNativeFullscreen, fullscreenElement, requestNativeFullscreen } from "@/lib/fullscreen";
import { DEFAULT_HOME_ACCENT, onHomeAccentChange, readHomeAccent } from "@/lib/homeAccent";
import { stillValues } from "@/lib/hoverPlay";
import { buildAiPrompt, buildShaderComponent, buildShaderUsage } from "@/lib/shaderExport";
import { decodeShareState, encodeShareState } from "@/lib/shareState";
import { THEME_MAP, WAVE_THEMES, type ThemeId } from "@/lib/themes";
import { useOnScreen } from "@/lib/useOnScreen";

/** The purple-tinted near-black of the sidebars and cards, and the faint purple of their edges. */
const SURFACE = "bg-[#18141d]";
const EDGE = "border-[#a78bfa]/[0.1]";

type CopyTarget = "code" | "ai" | "link" | "tab";
type CodeTab = "component" | "usage";
/** "native": the browser's full screen. "overlay": the page's own, where the browser's isn't allowed. */
type FullscreenMode = "off" | "native" | "overlay";

/** The interactive components, loaded in their own chunk so an animation's editor doesn't wait for them. */
const KitGallery = dynamic(() => import("@/components/KitGallery").then((m) => m.KitGallery));
/** One interactive component's page, in its own chunk too. */
const KitEditor = dynamic(() => import("@/components/studio/KitEditor").then((m) => m.KitEditor));

/** The filter pills after "All": the animations, then each kind of interactive component. */
const ANIMATIONS_PILL = "Animations";
const INTERACTIVE_PILL = "Interactive";
const CATEGORIES = [ANIMATIONS_PILL, INTERACTIVE_PILL];
/** Everything in the gallery: the animations and the interactive components. */
const TOTAL = ANIMATIONS.length + KIT_DEMOS.length;

/**
 * Below 1024px the stage and its actions stick to the top of the screen. Whatever scrolls into view under them
 * (a focused control, the code panel) stops below them: the stage's height plus the padding, buttons and fade
 * around it.
 */
const BELOW_STAGE =
  "scroll-mt-[calc(min(68vw,44svh)+92px)] sm:scroll-mt-[calc(min(56vw,46svh)+92px)] lg:scroll-mt-4";

const initialConfigs = () =>
  Object.fromEntries(ANIMATIONS.map((a) => [a.id, defaultConfig(a)])) as Record<string, ShaderConfig>;

/**
 * The Components section: a gallery of every animation and interactive component (/components/) and the editor for
 * one animation (/animations/<id>/). Both live in the section's layout, so switching between them keeps what was tuned and the
 * live canvases stay put. The URL is changed with history.pushState, which Next.js passes on to usePathname.
 */
export function AnimationStudio() {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const routeId = animationIdFromPath(pathname);
  const inStudio = routeId !== null;
  // An interactive component's page (/components/<id>/).
  const kitRouteId = kitIdFromPath(pathname);
  const inKit = kitRouteId !== null;
  const [lastKitId, setLastKitId] = useState(kitRouteId ?? KIT_DEMOS[0].id);
  const kitId = kitRouteId ?? lastKitId;
  // The colours picked on each component's page, kept while moving around so its card shows them too.
  const [kitLooks, setKitLooks] = useState<Record<string, KitLook>>({});
  const setKitLook = useCallback((id: string, look: KitLook) => setKitLooks((prev) => ({ ...prev, [id]: look })), []);
  const [kitOverlay, setKitOverlay] = useState(false);
  // While the gallery is up, the hidden stage keeps the last animation, so it doesn't rebuild a shader for nothing.
  const [lastId, setLastId] = useState(routeId ?? ANIMATIONS[0].id);
  const activeId = routeId ?? lastId;
  const [configs, setConfigs] = useState(initialConfigs);
  // The part whose colour is being changed. The picker shows only while one is open, and closes on another animation.
  const [editing, setEditing] = useState<{ id: string; slot: number } | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeTab, setCodeTab] = useState<CodeTab>("component");
  const [fullscreen, setFullscreen] = useState<FullscreenMode>("off");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [homeAccent, setHomeAccent] = useState(DEFAULT_HOME_ACCENT);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const gallerySearchRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const enterFullscreenRef = useRef<HTMLButtonElement | null>(null);
  const exitFullscreenRef = useRef<HTMLButtonElement | null>(null);
  const wasFullscreen = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const animGridRef = useRef<HTMLDivElement | null>(null);
  // The animation cards draw only while their grid is near the screen, leaving WebGL canvases for the
  // interactive components below it. While an animation is open they stay, so going back is instant.
  const animsNear = useOnScreen(animGridRef, "600px 0px");

  const anim = ANIMATION_MAP[activeId];
  const cfg = configs[activeId];
  const values = useMemo(() => toShaderValues(anim, cfg), [anim, cfg]);
  // While an animation is open its stage always plays, pointer on it or not. Behind the gallery it holds still.
  const stageValues = useMemo(() => (inStudio ? values : stillValues(values)), [inStudio, values]);
  // The search and the pills narrow the same lists: the gallery's cards and the sidebar's, animations and
  // interactive components alike.
  const searched = useMemo(() => searchAnimations(ANIMATIONS, query), [query]);
  const searchedKit = useMemo(() => searchAnimations(KIT_SEARCH_ITEMS, query), [query]);
  const results = useMemo(
    () => (category === null || category === ANIMATIONS_PILL ? searched : []),
    [searched, category]
  );
  const kitResults = useMemo(
    () => (category === null || category === INTERACTIVE_PILL ? searchedKit : []),
    [searchedKit, category]
  );
  const resultIds = useMemo(() => new Set(results.map((a) => a.id)), [results]);
  const kitIds = useMemo(() => new Set(kitResults.map((k) => k.id)), [kitResults]);
  const shownCount = results.length + kitResults.length;
  const filtering = query.trim() !== "" || category !== null;
  /** How many of the search's matches each pill holds. */
  const categoryCounts = useMemo<Record<string, number>>(
    () => ({ [ANIMATIONS_PILL]: searched.length, [INTERACTIVE_PILL]: searchedKit.length }),
    [searched, searchedKit]
  );
  const noMatch = `Nothing ${category ? `in ${category} ` : ""}matches${query.trim() ? ` “${query.trim()}”` : ""}.`;
  const showAll = () => {
    setQuery("");
    setCategory(null);
  };

  // The gallery and the editor are each built the first time they're shown, then kept (hidden) while the other is
  // up, so going back is instant. A page opened straight on one animation has no hidden gallery (its heading and a
  // dozen canvases), and the gallery has no hidden stage.
  const inGallery = !inStudio && !inKit;
  const [galleryBuilt, setGalleryBuilt] = useState(inGallery);
  const [editorBuilt, setEditorBuilt] = useState(inStudio);
  const [kitBuilt, setKitBuilt] = useState(inKit);
  if (inGallery && !galleryBuilt) setGalleryBuilt(true);
  if (inStudio && !editorBuilt) setEditorBuilt(true);
  if (inKit && !kitBuilt) setKitBuilt(true);

  // Moving to another animation (or the gallery) closes the code panel; leaving the editor leaves full screen.
  const [shownRoute, setShownRoute] = useState(routeId);
  if (shownRoute !== routeId) {
    setShownRoute(routeId);
    setCodeOpen(false);
    if (routeId === null && fullscreen === "overlay") setFullscreen("off");
  }

  useEdgeGlow(rootRef);
  const isFavorite = favorites.includes(activeId);
  const accent = cfg.colors[1];
  const openSlot = editing?.id === activeId && editing.slot < anim.colorLabels.length ? editing.slot : null;

  useEffect(() => {
    if (routeId) setLastId(routeId);
  }, [routeId]);

  useEffect(() => {
    if (kitRouteId) setLastKitId(kitRouteId);
  }, [kitRouteId]);

  const kitName = KIT_DEMOS.find((d) => d.id === kitId)?.name ?? "";
  useEffect(() => {
    document.title = inStudio
      ? `${anim.name} — kinetixUI`
      : inKit
        ? `${kitName} — kinetixUI`
        : "Components — kinetixUI";
  }, [inStudio, inKit, anim.name, kitName]);

  // Open a shared look from the URL, and load hearts saved in this browser.
  useEffect(() => {
    const shared = decodeShareState(window.location.search);
    if (shared) {
      setConfigs((prev) => ({ ...prev, [shared.anim.id]: shared.config }));
      // Older links point at the gallery (/animations/?a=…): move to the animation's own page.
      if (animationIdFromPath(window.location.pathname) !== shared.anim.id) {
        router.replace(`/animations/${shared.anim.id}/${window.location.search}`, { scroll: false });
      }
    } else if (isOldGalleryPath(window.location.pathname)) {
      // The gallery used to be /animations/: show its new address.
      const { pathname, search, hash } = window.location;
      window.history.replaceState(null, "", `${animationsPath(null, pathname)}${search}${hash}`);
    }
    setFavorites(readFavorites());
    return () => clearTimeout(copyTimer.current);
  }, [router]);

  // Edges light up in the colour picked on the homepage, and follow it when another tab changes it.
  useEffect(() => {
    setHomeAccent(readHomeAccent());
    return onHomeAccentChange(setHomeAccent);
  }, []);

  /** The search box on screen: the sidebar's on wide screens, else the gallery's own; null in a narrow editor. */
  const visibleSearch = () =>
    [searchRef.current, gallerySearchRef.current].find((el) => el && el.offsetParent !== null) ?? null;

  // "/" jumps to the search box on screen, unless someone is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      const input = visibleSearch();
      if (!input) return;
      e.preventDefault();
      input.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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

  // Focus goes to Exit on the way in, and back to the full screen button on the way out.
  useEffect(() => {
    const on = fullscreen !== "off";
    if (on) exitFullscreenRef.current?.focus({ preventScroll: true });
    else if (wasFullscreen.current) enterFullscreenRef.current?.focus({ preventScroll: true });
    wasFullscreen.current = on;
  }, [fullscreen]);

  // Back to the gallery from the browser's full screen: leave it.
  useEffect(() => {
    if (routeId === null && fullscreenElement()) exitNativeFullscreen();
  }, [routeId]);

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

  /** Opens an interactive component's page, or (null) goes back to the gallery. */
  const openKit = useCallback((id: string | null) => {
    if (id === null) {
      go(null, "push");
    } else {
      window.history.pushState(null, "", kitPath(id, window.location.pathname));
    }
    window.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Enter in a search box: open the first match, whichever kind it is. */
  const openFirst = () => {
    if (results[0]) {
      if (!(inStudio && results[0].id === activeId)) open(results[0].id);
    } else if (kitResults[0]) {
      if (!(inKit && kitResults[0].id === kitId)) openKit(kitResults[0].id);
    }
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

  /** Hearts or un-hearts an animation or an interactive component (the open animation by default). */
  const toggleFavorite = (id: string = activeId) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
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

  /** The browser's full screen where it's allowed, else the page's own, filling the window. */
  const enterFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    setFullscreen((await requestNativeFullscreen(el)) ? "native" : "overlay");
  };

  const exitFullscreen = () => {
    if (fullscreen === "native") exitNativeFullscreen();
    setFullscreen("off");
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
    <div
      ref={rootRef}
      className="relative min-h-screen bg-[#120F16] text-zinc-100"
      style={{ "--kx-glow": homeAccent } as CSSProperties}
    >
      <div
        className="pointer-events-none fixed right-0 top-0 h-[420px] w-[520px] kinetix-dots opacity-40"
        style={{
          maskImage: "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
        }}
      />

      <SiteHeader current="components" accent={accent} wide />

      {/*
        Wide screens (1280px and up): the list of everything, with its search, on the left of both the gallery
        and the editor, so it stays put while moving between them. Narrower screens: no sidebar.
      */}
      <main className={`relative ${fullscreen === "overlay" || kitOverlay ? "z-[60]" : "z-10"} xl:grid xl:min-h-[calc(100svh-76px)] xl:grid-cols-[264px_minmax(0,1fr)]`}>
        {/* Left: search, every animation and every interactive component */}
        <aside
          aria-label="All components"
          className={`relative hidden border-t ${EDGE} ${SURFACE} xl:block`}
        >
          <div className="sticky top-0 flex max-h-svh flex-col overflow-y-auto px-4 pb-8 pt-4">
            <SearchField
              inputRef={searchRef}
              value={query}
              onChange={setQuery}
              onSubmit={openFirst}
              placeholder={`Filter ${TOTAL} components…`}
            />

            <Link
              href="/components/"
              prefetch={false}
              aria-current={inGallery ? "page" : undefined}
              onClick={(e) => {
                if (!isPlainClick(e)) return;
                e.preventDefault();
                if (!inGallery) backToGallery();
              }}
              className={`relative mt-3 flex h-10 items-center gap-2.5 rounded-xl px-3 text-[13px] transition-colors active:scale-[0.98] ${
                inGallery ? "text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              {inGallery && <SidebarHighlight />}
              <LayoutGrid className="relative h-4 w-4" />
              <span className="relative">{inGallery ? "Viewing all components" : "All components"}</span>
            </Link>

            <div className="mt-4 flex items-center justify-between px-2.5 pb-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">Available</span>
              <span className="font-mono text-[11px] text-zinc-600">
                {filtering ? `${shownCount}/${TOTAL}` : TOTAL}
              </span>
            </div>

            <ul className="space-y-0.5">
              {results.map((a) => {
                const active = inStudio && a.id === activeId;
                return (
                  <li key={a.id}>
                    <Link
                      href={`/animations/${a.id}/`}
                      prefetch={false}
                      aria-current={active ? "page" : undefined}
                      onClick={(e) => {
                        if (!isPlainClick(e)) return;
                        e.preventDefault();
                        if (!active) open(a.id);
                      }}
                      className={`relative flex h-10 items-center gap-3 rounded-xl px-3 transition-colors active:scale-[0.98] ${
                        active ? "text-white" : "text-zinc-300 hover:bg-white/[0.04] hover:text-white"
                      }`}
                    >
                      {active && <SidebarHighlight />}
                      <span className="relative min-w-0 flex-1 truncate text-[13px] font-medium">{a.name}</span>
                      {favorites.includes(a.id) && (
                        <Heart className="relative h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" aria-label="Hearted" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {kitResults.length > 0 && (
              <>
                <p className="mt-4 px-2.5 pb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                  Interactive
                </p>
                <ul className="space-y-0.5">
                  {kitResults.map((k) => {
                    const active = inKit && k.id === kitId;
                    return (
                      <li key={k.id}>
                        <Link
                          href={`/components/${k.id}/`}
                          prefetch={false}
                          aria-current={active ? "page" : undefined}
                          onClick={(e) => {
                            if (!isPlainClick(e)) return;
                            e.preventDefault();
                            if (!active) openKit(k.id);
                          }}
                          className={`relative flex h-10 items-center gap-3 rounded-xl px-3 transition-colors active:scale-[0.98] ${
                            active ? "text-white" : "text-zinc-300 hover:bg-white/[0.04] hover:text-white"
                          }`}
                        >
                          {active && <SidebarHighlight />}
                          <span className="relative min-w-0 flex-1 truncate text-[13px] font-medium">{k.name}</span>
                          {favorites.includes(k.id) && (
                            <Heart className="relative h-3.5 w-3.5 shrink-0 fill-rose-500 text-rose-500" aria-label="Hearted" />
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {shownCount === 0 && (
              <p className="px-2.5 py-5 text-[12.5px] leading-relaxed text-zinc-500">
                {noMatch}{" "}
                <button
                  type="button"
                  onClick={showAll}
                  className="text-zinc-300 underline decoration-white/25 underline-offset-4 hover:text-white"
                >
                  Show all
                </button>
              </p>
            )}
          </div>
          <span data-edge="line" className="kx-edge-line right-0" />
        </aside>

        <div className="min-w-0">
          {/* Gallery. Hidden, not removed, while an animation is open, so its canvases don't get rebuilt. */}
          {galleryBuilt && (
            <div hidden={!inGallery} className="mx-auto max-w-[1320px] px-4 pb-20 pt-2 sm:px-8 sm:pt-6 xl:px-10">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 text-xs text-zinc-300">
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-black">New</span>
                    <span>
                      {ANIMATIONS.length} GPU animations · {KIT_DEMOS.length} interactive
                    </span>
                  </div>
                  <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[46px]">
                    Components
                  </h1>
                </div>
                <p className="max-w-sm text-[13.5px] leading-relaxed text-zinc-400 sm:pb-1 sm:text-right">
                  Hover an animation to play it, or open it to shape every colour and its motion. The interactive ones
                  work right here; open one to change its colours. Copy any of them; each works the moment you paste it.
                </p>
              </div>

              {/* Its own search box, for screens too narrow for the sidebar. */}
              <div className="mt-6 flex items-center gap-4 lg:mt-8 xl:hidden">
                <div className="w-full sm:max-w-[380px]">
                  <SearchField
                    inputRef={gallerySearchRef}
                    value={query}
                    onChange={setQuery}
                    onSubmit={openFirst}
                    placeholder={`Filter ${TOTAL} components…`}
                    size="md"
                  />
                </div>
                <p aria-live="polite" className="hidden shrink-0 font-mono text-[12px] text-zinc-500 sm:block">
                  {filtering ? `${shownCount} of ${TOTAL}` : ""}
                </p>
              </div>

              {/* Pills: narrow the cards to the animations or the interactive components, together with the search. */}
              <div
                role="group"
                aria-label="Filter by category"
                className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 xl:mt-8"
              >
                {[null, ...CATEGORIES].map((c) => {
                  const on = category === c;
                  const count = c === null ? searched.length + searchedKit.length : (categoryCounts[c] ?? 0);
                  return (
                    <button
                      key={c ?? "all"}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setCategory(c)}
                      className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition-[color,background-color,border-color,opacity,transform] active:scale-[0.97] ${
                        on
                          ? "border-white bg-white text-[#120F16]"
                          : "border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
                      } ${!on && count === 0 ? "opacity-45" : ""}`}
                    >
                      {c ?? "All"}
                      <span className="font-mono text-[11px] text-zinc-500">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5">
                {/* One heading over every card: the animations, then the interactive ones in the same grid. */}
                <div hidden={shownCount === 0}>
                  <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">Components</h2>
                  <p className="mb-5 mt-1.5 max-w-xl text-[14px] leading-relaxed text-zinc-400">
                    Hover an animation to play it, or try an interactive one right here. Open any of them to change its
                    colours and copy it.
                  </p>
                </div>
                <div ref={animGridRef} hidden={results.length === 0}>
                  <AnimationGallery
                    animations={ANIMATIONS}
                    visible={resultIds}
                    configs={configs}
                    onOpen={open}
                    live={animsNear || inStudio}
                  />
                </div>
                <div className={results.length > 0 && kitResults.length > 0 ? "mt-4 sm:mt-5" : ""}>
                  <KitGallery visible={kitIds} looks={kitLooks} onOpen={openKit} />
                </div>
                {shownCount === 0 && (
                  <div className={`rounded-[22px] border border-dashed ${EDGE} px-6 py-16 text-center`}>
                    <p className="text-[15px] text-zinc-300">{noMatch}</p>
                    <p className="mt-1.5 text-[13px] text-zinc-500">
                      {category
                        ? "Try another filter, or search all of them."
                        : "Try a name, a mood or a category, like “nature” or “neon”."}{" "}
                      <button
                        type="button"
                        onClick={() => {
                          showAll();
                          visibleSearch()?.focus();
                        }}
                        className="text-zinc-300 underline decoration-white/25 underline-offset-4 hover:text-white"
                      >
                        Show all
                      </button>
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/*
            One animation's editor: the stage with its colours, presets and motion under it, beside the sidebar on
            wide screens. Narrow screens: one column, with the stage stuck to the top.
            The main column is `contents` there, so the stage stays stuck all the way down to the motion controls.
          */}
          {editorBuilt && (
            <div
              hidden={!inStudio}
              className="px-4 pb-20 pt-2 sm:px-8 sm:pt-6 lg:grid lg:min-h-[calc(100svh-76px)] [&[hidden]]:hidden lg:grid-cols-[minmax(0,1fr)] lg:p-0"
            >
              {/* Main: stage, then its colours, presets and motion */}
              <div className="contents lg:block lg:min-w-0 lg:px-8 lg:pb-20 lg:pt-6 xl:px-10">
                <div className="contents lg:mx-auto lg:block lg:max-w-[1040px]">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <Link
                        href="/components/"
                        prefetch={false}
                        onClick={(e) => {
                          if (!isPlainClick(e)) return;
                          e.preventDefault();
                          backToGallery();
                        }}
                        className="-ml-1.5 mb-3 inline-flex h-8 items-center gap-1 rounded-lg pl-1 pr-2.5 text-[12.5px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-[0.97] xl:hidden"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        All components
                      </Link>
                      <div className="mb-2 flex items-center gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                          {anim.category}
                        </span>
                        {isNew(anim) && (
                          <span className="rounded-[6px] bg-[#3a2a6e]/90 px-1.5 py-[2px] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#cbbaff]">
                            New
                          </span>
                        )}
                      </div>
                      <h1 className="text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[40px]">
                        {anim.name}
                      </h1>
                    </div>
                    <p className="max-w-sm text-[13.5px] leading-relaxed text-zinc-400 sm:pb-1 sm:text-right lg:max-w-[17rem] xl:max-w-xs">
                      {anim.description}
                    </p>
                  </div>

                  {/*
                    Stage + actions. Narrow screens: sticks to the top so the preview stays in view while tuning, on a
                    solid backing above everything that scrolls under it, with a short fade along its bottom edge.
                  */}
                  <div className="sticky top-0 z-30 -mx-4 mt-6 bg-[#120F16] px-4 pb-3 pt-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:bg-gradient-to-b after:from-[#120F16] after:to-transparent after:content-[''] sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:mt-7 lg:bg-transparent lg:p-0 lg:after:hidden">
                    {/* Holds the stage's place, so the page doesn't jump while the stage fills the window. */}
                    <div className="relative h-[min(68vw,44svh)] sm:h-[min(56vw,46svh)] lg:aspect-[16/10] lg:h-auto lg:max-h-[max(300px,calc(100svh-440px))] lg:w-full">
                      <div
                        ref={stageRef}
                        data-edge="box"
                        role={fullscreen === "overlay" ? "dialog" : undefined}
                        aria-modal={fullscreen === "overlay" ? true : undefined}
                        aria-label={fullscreen === "overlay" ? `${anim.name}, full screen` : undefined}
                        className={`group/stage overflow-hidden bg-[#0B0B0F] [&:fullscreen]:rounded-none [&:fullscreen]:border-0 ${
                          fullscreen === "overlay"
                            ? "fixed inset-0 z-50 rounded-none"
                            : "absolute inset-0 rounded-[20px] border border-[#a78bfa]/[0.12] shadow-[0_30px_110px_rgba(0,0,0,0.85)]"
                        }`}
                      >
                        <KinetixShader frag={anim.frag} values={stageValues} className="absolute inset-0" />

                        {/* Top right: heart + full screen (or the way out of it) */}
                        <div className="absolute right-2.5 top-2.5 z-[2] flex items-center gap-1.5 sm:right-3.5 sm:top-3.5">
                          <HeartButton active={isFavorite} onClick={() => toggleFavorite()} />
                          {fullscreen === "off" ? (
                            <button
                              ref={enterFullscreenRef}
                              type="button"
                              onClick={() => void enterFullscreen()}
                              aria-label="Full screen"
                              title="Full screen"
                              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/35 text-zinc-200 backdrop-blur-md transition-colors hover:bg-black/55 hover:text-white active:scale-95"
                            >
                              <Maximize2 className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              ref={exitFullscreenRef}
                              type="button"
                              onClick={exitFullscreen}
                              aria-label="Exit full screen (Esc)"
                              className="flex h-9 items-center gap-1.5 rounded-full border border-white/15 bg-black/45 pl-3 pr-3.5 text-[12.5px] font-medium text-white backdrop-blur-md transition-colors hover:bg-black/65 active:scale-95"
                            >
                              <Minimize2 className="h-4 w-4" />
                              Exit <span className="font-mono text-[11px] font-normal text-zinc-400">(Esc)</span>
                            </button>
                          )}
                        </div>

                        {/* Bottom: previous / name / next */}
                        <div className="absolute inset-x-0 bottom-2.5 z-[2] flex justify-center sm:bottom-3.5">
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

                  {/* Colours: every colour the animation draws with. Clicking one opens a picker for it; clicking it again closes it. */}
                  <section
                    aria-label={`${anim.name} colours`}
                    data-edge="box"
                    onKeyDown={(e) => {
                      if (e.key !== "Escape" || openSlot === null || (e.target as HTMLElement).tagName === "INPUT") return;
                      setEditing(null);
                      document.getElementById(`colour-part-${openSlot}`)?.focus();
                    }}
                    className={`relative mt-3 rounded-[18px] border ${EDGE} ${SURFACE} p-3 sm:p-4 lg:mt-5 ${BELOW_STAGE}`}
                  >
                    <div className="flex items-center justify-between pb-3 pl-0.5">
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
                        const on = i === openSlot;
                        return (
                          <button
                            key={label}
                            id={`colour-part-${i}`}
                            type="button"
                            onClick={() => setEditing(on ? null : { id: activeId, slot: i })}
                            aria-expanded={on}
                            aria-controls="colour-editor"
                            title={`${on ? "Close" : "Change"} ${label} ${swatches[i]}`}
                            className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-0.5 pb-2 pt-1.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40 active:scale-[0.97] sm:px-1.5 ${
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

                    {/* Clipped while it opens and closes; the negative margin leaves room for thumbs and focus rings at the edges. */}
                    <AnimatePresence initial={false}>
                      {openSlot !== null && (
                        <motion.div
                          id="colour-editor"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          className="-mx-3 -mb-3 overflow-hidden px-3 pb-3 sm:-mx-4 sm:-mb-4 sm:px-4 sm:pb-4"
                        >
                          <ColorPicker
                            wide
                            className="mt-4"
                            label={anim.colorLabels[openSlot]}
                            value={swatches[openSlot]}
                            onChange={(hex) => setSwatch(openSlot, hex)}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </section>

                  {/* Presets and motion: side by side once there is room, stacked on phones */}
                  <div className={`mt-4 grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:mt-5 lg:gap-5 ${BELOW_STAGE}`}>
                    {/* Presets */}
                    <section
                      aria-label="Presets"
                      data-edge="box"
                      className={`relative rounded-[18px] border ${EDGE} ${SURFACE}`}
                    >
                      <div className="flex h-11 items-center gap-2 px-3.5 text-[12px] font-medium text-zinc-400">
                        <SwatchBook className="h-3.5 w-3.5" />
                        Presets
                      </div>

                      <div className="space-y-1 px-2 pb-2">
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
                                  className="absolute inset-0 rounded-xl border border-[#a78bfa]/[0.14] bg-white/[0.07]"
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

                    {/* Motion */}
                    <section
                      aria-label={`${anim.name} controls`}
                      data-edge="box"
                      className={`relative rounded-[18px] border ${EDGE} ${SURFACE} p-2`}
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
                        Drag a bar to change it, double-click to reset. Auto cursor keeps the animation drifting when your
                        pointer is away, here and in the copied component.
                      </p>
                    </section>
                  </div>

                  {/* Code */}
                  <div ref={codeRef} className={BELOW_STAGE}>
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
                            <div className={`border-t ${EDGE} px-4 py-2.5 font-mono text-[10.5px] text-zinc-500`}>
                              Needs only React · WebGL1 &amp; WebGL2 · works in Next.js and Vite
                            </div>
                          </div>
                        </motion.section>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* One interactive component's page. Kept (hidden) once built, like the editor, so going back is instant. */}
          {kitBuilt && (
            <div hidden={!inKit}>
              <KitEditor
                id={kitId}
                shown={inKit}
                look={kitLooks[kitId] ?? null}
                onLook={setKitLook}
                accent={homeAccent}
                favorite={favorites.includes(kitId)}
                onToggleFavorite={() => toggleFavorite(kitId)}
                onOpen={openKit}
                onOverlay={setKitOverlay}
              />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/** The sidebar's "you are here" pill. It slides between "All components" and the open animation. */
function SidebarHighlight() {
  return (
    <motion.span
      layoutId="animations-sidebar-active"
      transition={{ type: "spring", stiffness: 420, damping: 34 }}
      className="absolute inset-0 rounded-xl border border-[#a78bfa]/[0.14] bg-white/[0.06]"
    />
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
