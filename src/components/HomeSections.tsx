"use client";

import { motion } from "framer-motion";
import { Accent, SectionTitle, accentVars, reveal } from "@/components/sectionKit";
import { Showcase } from "@/components/Showcase";

/** The section under the hero: a heading, then the showcase cards, each showing a part of the site working. */
function WhatsInside() {
  return (
    <section id="whats-inside" className="mx-auto w-full max-w-[1220px] px-5 pb-28 pt-24 sm:px-8 sm:pt-32">
      <motion.div {...reveal} className="max-w-[620px]">
        <SectionTitle>
          Live pieces you tune, <Accent>then copy</Accent>
        </SectionTitle>
        <p className="mt-4 text-[16px] leading-relaxed text-zinc-400">
          Every piece runs right in the page. Change its colours and motion until it fits your project, then take
          the code with you.
        </p>
      </motion.div>
      <motion.div {...reveal}>
        <Showcase />
      </motion.div>
    </section>
  );
}

/**
 * Everything under the homepage hero, in the colours of the scene on show: `accent` for text and lines, `aura` for
 * the three colours the showcase draws with. Both are #rrggbb colours.
 */
export function HomeSections({ accent, aura }: { accent: string; aura: readonly [string, string, string] }) {
  return (
    <div className="kx-aura relative" style={accentVars(accent, aura)}>
      {/* Starts in --kx-floor, the colour the hero fades into (set on the page), and eases to the page colour. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[1100px] bg-[linear-gradient(to_bottom,var(--kx-floor,#120F16)_0%,color-mix(in_oklab,var(--kx-floor,#120F16)_88%,#120F16)_18%,color-mix(in_oklab,var(--kx-floor,#120F16)_62%,#120F16)_40%,color-mix(in_oklab,var(--kx-floor,#120F16)_32%,#120F16)_64%,color-mix(in_oklab,var(--kx-floor,#120F16)_10%,#120F16)_85%,#120F16_100%)]"
      />
      <div className="relative">
        <WhatsInside />
      </div>
    </div>
  );
}
