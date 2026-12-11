import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import type { NavId } from "@/lib/nav";
import { THEME_MAP } from "@/lib/themes";

interface ComingSoonPageProps {
  current: NavId;
  title: string;
  description: string;
}

/** A header section that has a page but nothing on it yet. */
export function ComingSoonPage({ current, title, description }: ComingSoonPageProps) {
  return (
    <div className="relative min-h-screen bg-[#09090B] text-zinc-100">
      <SiteHeader current={current} accent={THEME_MAP.halos.colors[1]} />

      <main className="relative z-10 mx-auto max-w-[1220px] px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
        <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-white sm:text-[56px]">
          {title}
        </h1>
        <p className="mt-4 max-w-md text-[14px] leading-relaxed text-zinc-400">{description}</p>

        <div className="mt-9 flex flex-col items-start gap-4 rounded-[20px] border border-dashed border-white/[0.12] bg-white/[0.02] px-6 py-10 sm:px-8">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
            Coming soon
          </span>
          <p className="max-w-sm text-[14px] leading-relaxed text-zinc-400">
            Nothing here yet. In the meantime, the animations are ready to tune and copy.
          </p>
          <Link
            href="/animations/"
            className="group flex items-center gap-1.5 text-[13px] font-medium text-white transition-opacity active:opacity-70"
          >
            Browse animations
            <ArrowRight className="h-3.5 w-3.5 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
          </Link>
        </div>
      </main>
    </div>
  );
}
