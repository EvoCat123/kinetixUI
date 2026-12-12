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
import { kitDemo, kitSection, kitSectionOf, type KitDemo, type KitSectionId } from "@/lib/kit";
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
 * The interactive components in the Components gallery: a section per kind (ScratchCard, XRayLens…), with an anchor
 * so /components/#scratch-card jumps to it. A section shows while any of its components matches the search.
 */
export function KitGallery({ visible, accent }: KitGalleryProps) {
  return (
    <KitAccent.Provider value={accent}>
      <KitVisible.Provider value={visible}>
        <div className="flex flex-col gap-14 sm:gap-16">
        <ComponentSection id="scratch-card">
          <KitCard id="gold-foil-ticket">
            <GoldFoilTicket />
          </KitCard>
          <KitCard id="holo-coupon">
            <HoloCoupon />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="x-ray-lens">
          <KitCard id="luggage-scan">
            <LuggageScan />
          </KitCard>
          <KitCard id="watch-movement">
            <WatchMovement />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="polaroid-develop">
          <KitCard id="instant-classic">
            <InstantClassic />
          </KitCard>
          <KitCard id="darkroom-tray">
            <DarkroomTray />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="bubble-chat">
          <KitCard id="gooey-messenger">
            <GooeyMessenger />
          </KitCard>
          <KitCard id="comic-balloons">
            <ComicBalloons />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="shutter-card">
          <KitCard id="aperture-iris">
            <ApertureIris />
          </KitCard>
          <KitCard id="louvre-blinds">
            <LouvreBlinds />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="tape-deck">
          <KitCard id="cassette-deck">
            <CassetteDeck />
          </KitCard>
          <KitCard id="reel-to-reel">
            <ReelToReel />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="heat-touch">
          <KitCard id="thermal-camera">
            <ThermalCamera />
          </KitCard>
          <KitCard id="liquid-crystal">
            <LiquidCrystal />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="magnet-board">
          <KitCard id="fridge-poetry">
            <FridgePoetry />
          </KitCard>
          <KitCard id="iron-filings">
            <IronFilings />
          </KitCard>
        </ComponentSection>
        <ComponentSection id="wallpapers">
          <KitCard id="dune-night">
            <DuneNight />
          </KitCard>
          <KitCard id="tide-clock">
            <TideClock />
          </KitCard>
        </ComponentSection>
        </div>
      </KitVisible.Provider>
    </KitAccent.Provider>
  );
}

const KitVisible = createContext<Set<string>>(new Set());

function ComponentSection({ id, children }: { id: KitSectionId; children: ReactNode }) {
  const section = kitSection(id);
  const visible = useContext(KitVisible);
  const shown = section.demos.some((d) => visible.has(d.id));
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-6 ${shown ? "" : "hidden"}`}>
      <h2 id={`${id}-title`} className="text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">
        {section.title}
      </h2>
      <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-zinc-400">{section.blurb}</p>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">{children}</div>
    </section>
  );
}

/** The homepage colour, for the copy buttons. */
const KitAccent = createContext(DEFAULT_HOME_ACCENT);

type CopyTarget = "code" | "ai";

/** A live component with its name, what it does, and buttons to copy it or start it over. */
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
  // WebGL ones run only while on screen, so the page stays under the browser's limit on WebGL canvases. The rest
  // start a little before they scroll into view and then stay, keeping whatever was done to them.
  const live = useOnScreen(stageRef, demo.webgl ? "80px 0px" : "600px 0px", !demo.webgl);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async (target: CopyTarget) => {
    const file = code.text ?? (await code.load());
    if (!file) return;
    const text = target === "code" ? file : buildKitAiPrompt(demo, kitSectionOf(demo), file);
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
      className={`relative scroll-mt-6 flex-col rounded-[22px] ${shown ? "flex" : "hidden"} border border-[#a78bfa]/[0.1] bg-[#18141d] p-2.5 transition-[border-color,background-color] duration-200 hover:border-[#a78bfa]/[0.16] hover:bg-[#1c1722]`}
    >
      <div className="flex items-center gap-2.5 px-2 pb-3 pt-1.5">
        <h3 className="text-[18px] font-semibold tracking-[-0.01em] text-white">{demo.name}</h3>
        {demo.sound && (
          <span className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-[3px] text-[11px] font-medium text-zinc-400">
            <Volume2 className="h-3 w-3" aria-hidden />
            Sound
          </span>
        )}
        {demo.resettable && (
          <button
            type="button"
            onClick={() => setRun((n) => n + 1)}
            className="ml-auto flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-[0.97]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Reset
          </button>
        )}
      </div>

      <div ref={stageRef} className="relative h-[460px] overflow-hidden rounded-[15px] bg-[#0c0a10]">
        {/* A new key starts the component over from scratch. */}
        <div key={run} className="absolute inset-0">
          {live && children}
        </div>
      </div>

      <div className="flex flex-1 flex-col px-2.5 pb-2 pt-4">
        <p className="text-[14px] leading-relaxed text-zinc-300">{demo.description}</p>
        <p className="mt-2.5 text-[12.5px] text-zinc-500">
          <span className="mr-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a99ad6]">Try</span>
          {demo.hint}
        </p>
        <div className="mt-auto grid grid-cols-[1.4fr_1fr] gap-2 pt-5">
          <button
            type="button"
            onClick={() => copy("code")}
            onPointerEnter={code.prefetch}
            onFocus={code.prefetch}
            className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
            style={{ backgroundColor: accent, color: textOn(accent) }}
          >
            {copied === "code" ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
            <span className="truncate">
              {copied === "code" ? "Copied" : <>Copy<span className="hidden sm:inline"> component</span></>}
            </span>
          </button>
          <button
            type="button"
            onClick={() => copy("ai")}
            onPointerEnter={code.prefetch}
            onFocus={code.prefetch}
            aria-label={copied === "ai" ? "Copied" : "Copy for AI"}
            className="flex h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-[13px] text-zinc-200 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-[0.98]"
          >
            {copied === "ai" ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <Sparkles className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{copied === "ai" ? "Copied" : "Copy for AI"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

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
