"use client";

import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { KinetixShader } from "@/components/KinetixShader";
import { SiteHeader } from "@/components/SiteHeader";
import { ANIMATIONS } from "@/lib/animations";
import { DEFAULT_HOME_ACCENT } from "@/lib/homeAccent";
import { HOME_SCENES } from "@/lib/homeScenes";
import { KIT_DEMOS } from "@/lib/kit";
import { WinterLayer } from "@/components/WinterLayer";
import { HomeSections } from "@/components/HomeSections";

/** Every animation and interactive component on the Components page. */
const LIVE_PIECES = ANIMATIONS.length + KIT_DEMOS.length;

export default function HomePage() {
  const [sceneId, setSceneId] = useState(HOME_SCENES[0].id);
  const scene = HOME_SCENES.find((s) => s.id === sceneId) ?? HOME_SCENES[0];
  // The "more below" cue goes away once someone starts scrolling, and comes back at the top.
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY < 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      className="kx-floor relative min-h-screen bg-[#120F16] text-zinc-100"
      style={{ "--kx-floor": scene.floor } as CSSProperties}
    >
      {/* Hero: Cherry Blossom fills the first screen, with the headline over it. */}
      <section className="relative h-[100svh] min-h-[560px] overflow-hidden">
        <KinetixShader frag={scene.frag} values={scene.values} className="absolute inset-0" />
        {/* A short dip through the page colour, so switching scenes fades instead of jumping. */}
        <AnimatePresence initial={false}>
          <motion.div
            key={scene.id}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-0 bg-[#120F16]"
          />
        </AnimatePresence>
        {/* A soft shade behind the words, so bright petals drifting past never make them hard to read. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(ellipse 46% 34% at 50% 50%, rgba(10,4,8,0.5), transparent 70%)" }}
        />
        {/* The scene fades into --kx-floor, the colour the sections under it start from, so there is no seam. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-[color:var(--kx-floor)]" />

        <div className="absolute inset-x-0 top-0 z-20 px-3 pt-3 sm:px-5 sm:pt-4">
          <SiteHeader current="home" accent={DEFAULT_HOME_ACCENT} glass />
        </div>

        <div className="pointer-events-none relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="text-[40px] font-bold leading-[1.04] tracking-[-0.04em] text-white [text-shadow:0_2px_40px_rgba(0,0,0,0.5)] sm:text-[60px] lg:text-[80px]"
          >
            Custom animations for <br className="hidden sm:block" />
            projects people remember.
          </motion.h1>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <Link
              href="/components/"
              className="group pointer-events-auto mt-8 inline-flex h-[50px] items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black shadow-[0_10px_40px_rgba(0,0,0,0.35)] transition-transform hover:-translate-y-px active:scale-[0.98]"
            >
              Explore {LIVE_PIECES} Live Pieces
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/docs/"
              className="pointer-events-auto mt-4 block text-[14px] font-medium text-white/80 underline decoration-white/30 underline-offset-4 [text-shadow:0_1px_12px_rgba(0,0,0,0.6)] transition-colors hover:text-white hover:decoration-white"
            >
              How to install
            </Link>
          </motion.div>
        </div>

        {/* Scene switcher: a frosted row of the hero's scenes, above the snow piles. */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-x-0 bottom-[clamp(76px,11vh,112px)] z-30 flex justify-center px-3"
        >
          <div
            role="radiogroup"
            aria-label="Background scene"
            className="flex max-w-full flex-wrap justify-center gap-1 rounded-[22px] border border-white/10 bg-[#140A10]/45 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_10px_40px_rgba(0,0,0,0.3)] backdrop-blur-xl sm:flex-nowrap sm:rounded-full"
          >
            {HOME_SCENES.map((s) => {
              const active = s.id === scene.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSceneId(s.id)}
                  className={`relative flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] transition-colors active:scale-[0.97] ${
                    active ? "text-black" : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="scene-pill"
                      className="absolute inset-0 rounded-full bg-white"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span
                    aria-hidden
                    className="relative h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/20"
                    style={{ background: `linear-gradient(135deg, ${s.values.colors[0]}, ${s.values.colors[1]})` }}
                  />
                  <span className="relative whitespace-nowrap font-medium">{s.name}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* "More below" cue: a gently bobbing arrow under the scene switcher that scrolls to the showcase. */}
        <AnimatePresence>
          {atTop && (
            <motion.a
              href="#whats-inside"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById("whats-inside")?.scrollIntoView({ behavior: "smooth" });
              }}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.5, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="group absolute inset-x-0 bottom-[clamp(10px,2vh,22px)] z-30 mx-auto flex w-fit flex-col items-center gap-1.5 text-[13px] font-medium text-white/85 [text-shadow:0_1px_12px_rgba(0,0,0,0.6)] transition-colors hover:text-white"
            >
              See what&apos;s inside
              <span className="kx-bob flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#140A10]/45 backdrop-blur-md transition-colors group-hover:bg-white group-hover:text-black">
                <ChevronDown className="h-4 w-4" aria-hidden />
              </span>
            </motion.a>
          )}
        </AnimatePresence>
      </section>

      <HomeSections accent={scene.accent} aura={scene.aura} />

      <WinterLayer />
    </div>
  );
}
