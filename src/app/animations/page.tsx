import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ComingSoonPage } from "@/components/ComingSoonPage";
import { GradientWaves } from "@/components/GradientWaves";
import { SiteHeader } from "@/components/SiteHeader";
import { ANIMATIONS } from "@/lib/animations";
import { THEME_MAP } from "@/lib/themes";

export const metadata: Metadata = {
  title: "Animations — kinetixUI",
  description: "Every kinetixUI animation, ready to tune and copy into your site.",
};

export default function AnimationsPage() {
  if (ANIMATIONS.length === 0) {
    return (
      <ComingSoonPage
        current="animations"
        title="Animations"
        description="More animations to tune and copy into your site, alongside the Gradient Waves on the home page."
      />
    );
  }

  return (
    <div className="relative min-h-screen bg-[#09090B] text-zinc-100">
      <SiteHeader current="animations" accent={THEME_MAP.halos.colors[1]} />

      <main className="relative z-10 mx-auto max-w-[1220px] px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
        <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-white sm:text-[56px]">
          Animations
        </h1>
        <p className="mt-4 max-w-md text-[14px] leading-relaxed text-zinc-400">
          Pick one to open its studio. Tune the colours and motion, then copy a component that works the moment you
          paste it.
        </p>

        <ul className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ANIMATIONS.map((a) => (
            <li key={a.id}>
              <Link
                href={a.href}
                className="group block overflow-hidden rounded-[20px] border border-white/[0.09] bg-[#0B0B0F] shadow-[0_24px_70px_rgba(0,0,0,0.6)] transition-[transform,border-color] duration-200 hover:border-white/20 active:scale-[0.98]"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <GradientWaves {...a.preview} className="absolute inset-0" />
                </div>
                <div className="flex items-center justify-between gap-4 border-t border-white/[0.07] px-5 py-4">
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-semibold tracking-tight text-white">{a.name}</h2>
                    <p className="mt-1 text-[13px] leading-snug text-zinc-400">{a.description}</p>
                    <p className="mt-2 font-mono text-[11px] text-zinc-500">{a.presetCount} presets</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
