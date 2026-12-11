"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Copy, RotateCcw, Sparkles, Volume2 } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { textOn } from "@/lib/color";
import { copyText } from "@/lib/copyText";
import { useEdgeGlow } from "@/lib/edgeGlow";
import { DEFAULT_HOME_ACCENT, onHomeAccentChange, readHomeAccent } from "@/lib/homeAccent";
import { KIT_PAGES, kitDemo, kitPage, type KitDemo, type KitPageDef } from "@/lib/kit";
import { buildKitAiPrompt, buildKitComponent } from "@/lib/kitExport";
import { loadKitSource } from "@/lib/kitSources";

/** One of the component pages in the header (ScratchCard, XRayLens…): its title, then a card per component. */
export function KitPage({ id, children }: { id: KitPageDef["id"]; children: ReactNode }) {
  const page = kitPage(id);
  const [accent, setAccent] = useState(DEFAULT_HOME_ACCENT);
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEdgeGlow(rootRef);

  useEffect(() => {
    setAccent(readHomeAccent());
    return onHomeAccentChange(setAccent);
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative min-h-screen bg-[#120F16] text-zinc-100"
      style={{ "--kx-glow": accent } as CSSProperties}
    >
      <SiteHeader current={id} accent={accent} wide />
      <main className="relative z-10 mx-auto max-w-[1320px] px-4 pb-24 pt-4 sm:px-8 sm:pt-8">
        <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-white sm:text-[56px]">
          {page.title}
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-zinc-400">{page.blurb}</p>
        <KitAccent.Provider value={accent}>
          <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">{children}</div>
        </KitAccent.Provider>
      </main>
    </div>
  );
}

/** The homepage colour, for the copy buttons. */
const KitAccent = createContext(DEFAULT_HOME_ACCENT);

type CopyTarget = "code" | "ai";

/** A live component with its name, what it does, and buttons to copy it or start it over. */
export function KitCard({ id, children }: { id: string; children: ReactNode }) {
  const demo = kitDemo(id);
  const accent = useContext(KitAccent);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const code = useKitCode(demo);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async (target: CopyTarget) => {
    const file = code.text ?? (await code.load());
    if (!file) return;
    const page = kitPageOf(demo);
    const text = target === "code" ? file : buildKitAiPrompt(demo, page, file);
    if (await copyText(text)) {
      setCopied(target);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 1600);
    }
  };

  return (
    <article
      data-edge="box"
      className="flex flex-col rounded-[22px] border border-[#a78bfa]/[0.1] bg-[#18141d] p-2.5 transition-[border-color,background-color] duration-200 hover:border-[#a78bfa]/[0.16] hover:bg-[#1c1722]"
    >
      <div className="flex items-center gap-2.5 px-2 pb-3 pt-1.5">
        <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-white">{demo.name}</h2>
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

      {/* A new key starts the component over from scratch. */}
      <div key={run} className="relative h-[460px] overflow-hidden rounded-[15px] bg-[#0c0a10]">
        {children}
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

function kitPageOf(demo: KitDemo): KitPageDef {
  const demoId = demo.id;
  const page = KIT_PAGES.find((p) => p.demos.some((d) => d.id === demoId));
  if (!page) throw new Error(`No kit page holds "${demoId}"`);
  return page;
}

/**
 * The copyable file, fetched in the background soon after the card appears (or as soon as a copy button is
 * pointed at), so a click can copy straight away: some browsers only allow clipboard writes right after the click.
 */
function useKitCode(demo: KitDemo) {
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
    const id = setTimeout(load, 2500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { text, load, prefetch: () => void load() };
}
