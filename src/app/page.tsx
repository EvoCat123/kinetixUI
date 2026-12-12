"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { KinetixShader } from "@/components/KinetixShader";
import { SiteHeader } from "@/components/SiteHeader";
import { ANIMATIONS, ANIMATION_MAP, defaultConfig, toShaderValues } from "@/lib/animations";
import { DEFAULT_HOME_ACCENT } from "@/lib/homeAccent";
import { KIT_DEMOS } from "@/lib/kit";

/** The homepage hero: Cherry Blossom as it comes, Sakura colours and its own defaults. */
const BLOSSOM = ANIMATION_MAP["cherry-blossom"];
const BLOSSOM_VALUES = toShaderValues(BLOSSOM, defaultConfig(BLOSSOM));

/** Every animation and interactive component on the Components page. */
const LIVE_PIECES = ANIMATIONS.length + KIT_DEMOS.length;

export default function HomePage() {
  return (
    <div className="relative min-h-screen bg-[#120F16] text-zinc-100">
      {/* Hero: Cherry Blossom fills the first screen, with the headline over it. */}
      <section className="relative h-[100svh] min-h-[560px] overflow-hidden">
        <KinetixShader frag={BLOSSOM.frag} values={BLOSSOM_VALUES} className="absolute inset-0" />
        {/* A soft shade behind the words, so bright petals drifting past never make them hard to read. */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(ellipse 46% 34% at 50% 50%, rgba(10,4,8,0.5), transparent 70%)" }}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[#120F16]" />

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
          </motion.div>
        </div>
      </section>
    </div>
  );
}
