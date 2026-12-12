"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Check, Copy, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { ApertureIris } from "@/components/kit/ApertureIris";
import { CassetteDeck } from "@/components/kit/CassetteDeck";
import { ComicBalloons } from "@/components/kit/ComicBalloons";
import { DarkroomTray } from "@/components/kit/DarkroomTray";
import { DuneNight } from "@/components/kit/DuneNight";
import { FridgePoetry } from "@/components/kit/FridgePoetry";
import { GoldFoilTicket } from "@/components/kit/GoldFoilTicket";
import { GooeyMessenger } from "@/components/kit/GooeyMessenger";
import { Rating } from "@/components/Rating";
import { HoloCoupon } from "@/components/kit/HoloCoupon";
import { InstantClassic } from "@/components/kit/InstantClassic";
import { IronFilings } from "@/components/kit/IronFilings";
import { LiquidCrystal } from "@/components/kit/LiquidCrystal";
import { LouvreBlinds } from "@/components/kit/LouvreBlinds";
import { LuggageScan } from "@/components/kit/LuggageScan";
import { ReelToReel } from "@/components/kit/ReelToReel";
import { ThermalCamera } from "@/components/kit/ThermalCamera";
import { TideClock } from "@/components/kit/TideClock";
import { WatchMovement } from "@/components/kit/WatchMovement";
import { textOn } from "@/lib/color";
import { copyText } from "@/lib/copyText";
import { DEFAULT_HOME_ACCENT } from "@/lib/homeAccent";
import { kitDemo, kitSectionOf, type KitDemo } from "@/lib/kit";
import { buildKitAiPrompt, buildKitComponent } from "@/lib/kitExport";
import { loadKitSource } from "@/lib/kitSources";
import { useOnScreen } from "@/lib/useOnScreen";

interface KitGalleryProps {
  /** The ids of the components to show; the rest are hidden. */
  visible: Set<string>;
  /** The homepage colour, for the copy buttons. */
  accent: string;
}

/**
 * The interactive components in the Components gallery: one grid of cards, like the animations above it. Old links to
 * a kind of component (/components/#scratch-card, which the copied files carry) land on that kind's first card.
 */
export function KitGallery({ visible, accent }: KitGalleryProps) {
  return (
    <KitAccent.Provider value={accent}>
      <KitVisible.Provider value={visible}>
        <section aria-labelledby="interactive-title" className={visible.size > 0 ? "" : "hidden"}>
          <h2 id="interactive-title" className="text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">
            Interactive
          </h2>
          <p className="mb-5 mt-1.5 max-w-xl text-[14px] leading-relaxed text-zinc-400">
            Live components. Try one right here, then copy it.
          </p>
          <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
            <KitCard id="gold-foil-ticket">
              <GoldFoilTicket />
            </KitCard>
            <KitCard id="holo-coupon">
              <HoloCoupon />
            </KitCard>
            <KitCard id="luggage-scan">
              <LuggageScan />
            </KitCard>
            <KitCard id="watch-movement">
              <WatchMovement />
            </KitCard>
            <KitCard id="instant-classic">
              <InstantClassic />
            </KitCard>
            <KitCard id="darkroom-tray">
              <DarkroomTray />
            </KitCard>
            <KitCard id="gooey-messenger">
              <GooeyMessenger />
            </KitCard>
            <KitCard id="comic-balloons">
              <ComicBalloons />
            </KitCard>
            <KitCard id="aperture-iris">
              <ApertureIris />
            </KitCard>
            <KitCard id="louvre-blinds">
              <LouvreBlinds />
            </KitCard>
            <KitCard id="cassette-deck">
              <CassetteDeck />
            </KitCard>
            <KitCard id="reel-to-reel">
              <ReelToReel />
            </KitCard>
            <KitCard id="thermal-camera">
              <ThermalCamera />
            </KitCard>
            <KitCard id="liquid-crystal">
              <LiquidCrystal />
            </KitCard>
            <KitCard id="fridge-poetry">
              <FridgePoetry />
            </KitCard>
            <KitCard id="iron-filings">
              <IronFilings />
            </KitCard>
            <KitCard id="dune-night">
              <DuneNight />
            </KitCard>
            <KitCard id="tide-clock">
              <TideClock />
            </KitCard>
          </div>
        </section>
      </KitVisible.Provider>
    </KitAccent.Provider>
  );
}

const KitVisible = createContext<Set<string>>(new Set());

/** The homepage colour, for the copy buttons. */
const KitAccent = createContext(DEFAULT_HOME_ACCENT);

type CopyTarget = "code" | "ai";

/**
 * A live component in a card shaped like an animation card: the component on top, then its name with its score
 * opposite, and buttons to start it over or copy it underneath.
 */
function KitCard({ id, children }: { id: string; children: ReactNode }) {
  const demo = kitDemo(id);
  const accent = useContext(KitAccent);
  const shown = useContext(KitVisible).has(id);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const code = useKitCode(demo, cardRef);
  const section = kitSectionOf(demo);
  // WebGL ones run only while on screen, so the page stays under the browser's limit on WebGL canvases. The rest
  // start a little before they scroll into view and then stay, keeping whatever was done to them.
  const live = useOnScreen(stageRef, demo.webgl ? "80px 0px" : "600px 0px", !demo.webgl);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async (target: CopyTarget) => {
    const file = code.text ?? (await code.load());
    if (!file) return;
    const text = target === "code" ? file : buildKitAiPrompt(demo, section, file);
    if (await copyText(text)) {
      setCopied(target);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 1600);
    }
  };

  return (
    <article
      ref={cardRef}
      id={demo.id}
      data-edge="box"
      // The card is too big for the glow to reach its edges from the component in the middle, so the nearest edge lights.
      data-edge-nearest=""
      className={`relative scroll-mt-6 rounded-[22px] ${shown ? "block" : "hidden"} border border-[#a78bfa]/[0.1] bg-[#18141d] p-2.5 transition-[border-color,background-color] duration-200 hover:border-[#a78bfa]/[0.16] hover:bg-[#1c1722]`}
    >
      {/* Where a link to this kind of component lands (/components/#scratch-card), a little above its first card. */}
      {section.demos[0].id === demo.id && (
        <span id={section.id} aria-hidden className="pointer-events-none absolute -top-6 left-0" />
      )}

      <div ref={stageRef} className="relative h-[460px] overflow-hidden rounded-[15px] bg-[#0c0a10]">
        {/* A new key starts the component over from scratch. */}
        <div key={run} className="absolute inset-0">
          {live && children}
        </div>
      </div>

      <div className="px-2.5 pb-2 pt-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex min-w-0 items-center gap-2 text-[18px] font-semibold tracking-[-0.01em] text-white">
            <span className="truncate">{demo.name}</span>
            {demo.sound && <Volume2 className="h-4 w-4 shrink-0 text-zinc-500" aria-label="Plays sound" />}
          </h3>
          <Rating id={demo.id} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {demo.resettable && (
            <button
              type="button"
              onClick={() => setRun((n) => n + 1)}
              aria-label="Reset"
              title="Reset"
              className={`${BUTTON} w-9 border border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/20 hover:bg-white/[0.08] hover:text-white`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
          )}
          <button
            type="button"
            onClick={() => copy("code")}
            onPointerEnter={code.prefetch}
            onFocus={code.prefetch}
            aria-label={copied === "code" ? "Copied" : "Copy component"}
            className={`${BUTTON} px-3 font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] hover:brightness-110`}
            style={{ backgroundColor: accent, color: textOn(accent) }}
          >
            {copied === "code" ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
            {copied === "code" ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            onClick={() => copy("ai")}
            onPointerEnter={code.prefetch}
            onFocus={code.prefetch}
            aria-label={copied === "ai" ? "Copied" : "Copy for AI"}
            className={`${BUTTON} px-3 border border-white/10 bg-white/[0.04] text-zinc-200 hover:border-white/20 hover:bg-white/[0.08] hover:text-white`}
          >
            {copied === "ai" ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0" />
            )}
            {copied === "ai" ? "Copied" : "Copy for AI"}
          </button>
        </div>
      </div>
    </article>
  );
}

/** The card's small buttons, all one height. */
const BUTTON =
  "flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] text-[12.5px] transition-[color,background-color,border-color,filter,transform] active:scale-[0.97]";

/**
 * The copyable file, fetched in the background a moment after the card comes on screen (or as soon as a copy button
 * is pointed at), so a click can copy straight away: some browsers only allow clipboard writes right after the click.
 * Only cards someone scrolls to are fetched, so the page doesn't download all 18 files up front.
 */
function useKitCode(demo: KitDemo, cardRef: RefObject<HTMLElement | null>) {
  const [text, setText] = useState<string | null>(null);
  const pending = useRef<Promise<string | null> | null>(null);

  const load = () => {
    if (!pending.current) {
      pending.current = loadKitSource(demo.componentName)
        .then(({ component, runtime }) => {
          const file = buildKitComponent(component, runtime);
          setText(file);
          return file;
        })
        .catch((err) => {
          console.warn(err);
          pending.current = null;
          return null;
        });
    }
    return pending.current;
  };

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      seen.disconnect();
      timer = setTimeout(load, 1200);
    });
    seen.observe(card);
    return () => {
      seen.disconnect();
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { text, load, prefetch: () => void load() };
}
