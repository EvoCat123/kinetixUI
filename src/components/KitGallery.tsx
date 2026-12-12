"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, RotateCcw, Volume2 } from "lucide-react";
import { KIT_REGISTRY } from "@/components/kitRegistry";
import { Rating } from "@/components/Rating";
import { isPlainClick } from "@/components/studio/AnimationGallery";
import { KIT_DEMOS, kitDemo, kitSectionOf } from "@/lib/kit";
import type { KitLook } from "@/lib/kitColors";
import { useOnScreen } from "@/lib/useOnScreen";

interface KitGalleryProps {
  /** The ids of the components to show; the rest are hidden. */
  visible: Set<string>;
  /** What was picked on each component's page, so its card shows the same colours. */
  looks: Record<string, KitLook>;
  /** Opens a component's page. */
  onOpen: (id: string) => void;
}

/**
 * The interactive components in the Components gallery: one grid of cards, like the animations above it. Old links to
 * a kind of component (/components/#scratch-card, which the copied files carry) land on that kind's first card.
 */
export function KitGallery({ visible, looks, onOpen }: KitGalleryProps) {
  return (
    <section aria-labelledby="interactive-title" className={visible.size > 0 ? "" : "hidden"}>
      <h2 id="interactive-title" className="text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">
        Interactive
      </h2>
      <p className="mb-5 mt-1.5 max-w-xl text-[14px] leading-relaxed text-zinc-400">
        Live components. Try one right here, or open it to change its colours and copy it.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-2">
        {KIT_DEMOS.map((d) => (
          <KitCard key={d.id} id={d.id} shown={visible.has(d.id)} colors={looks[d.id]?.colors} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}

/**
 * A live component in a card shaped like an animation card: the component on top, then its name with its score
 * opposite and its kind underneath. The name opens its page, where its colours and the copy buttons are.
 */
function KitCard({
  id,
  shown,
  colors,
  onOpen,
}: {
  id: string;
  shown: boolean;
  colors?: Record<string, string>;
  onOpen: (id: string) => void;
}) {
  const demo = kitDemo(id);
  const section = kitSectionOf(demo);
  const { Component } = KIT_REGISTRY[id];
  const [run, setRun] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  // WebGL ones run only while on screen, so the page stays under the browser's limit on WebGL canvases. The rest
  // start a little before they scroll into view and then stay, keeping whatever was done to them.
  const live = useOnScreen(stageRef, demo.webgl ? "80px 0px" : "600px 0px", !demo.webgl);

  return (
    <article
      id={demo.id}
      data-edge="box"
      // The card is too big for the glow to reach its edges from the component in the middle, so the nearest edge lights.
      data-edge-nearest=""
      className={`group relative scroll-mt-6 rounded-[22px] ${shown ? "block" : "hidden"} border border-[#a78bfa]/[0.1] bg-[#18141d] p-2.5 transition-[border-color,background-color] duration-200 hover:border-[#a78bfa]/[0.16] hover:bg-[#1c1722]`}
    >
      {/* Where a link to this kind of component lands (/components/#scratch-card), a little above its first card. */}
      {section.demos[0].id === demo.id && (
        <span id={section.id} aria-hidden className="pointer-events-none absolute -top-6 left-0" />
      )}

      <div ref={stageRef} className="relative h-[460px] overflow-hidden rounded-[15px] bg-[#0c0a10]">
        {/* A new key starts the component over from scratch. */}
        <div key={run} className="absolute inset-0">
          {live && <Component colors={colors} />}
        </div>
        {demo.resettable && (
          <button
            type="button"
            onClick={() => setRun((n) => n + 1)}
            aria-label={`Start ${demo.name} over`}
            title="Start over"
            className="absolute right-3 top-3 z-[2] flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/35 text-zinc-200 backdrop-blur-md transition-colors hover:bg-black/55 hover:text-white active:scale-95"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      <Link
        href={`/components/${demo.id}/`}
        prefetch={false}
        onClick={(e) => {
          if (!isPlainClick(e)) return;
          e.preventDefault();
          onOpen(demo.id);
        }}
        className="block rounded-[14px] px-2.5 pb-3 pt-4 outline-none focus-visible:ring-2 focus-visible:ring-white/40"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex min-w-0 items-center gap-2 text-[18px] font-semibold tracking-[-0.01em] text-white">
            <span className="truncate">{demo.name}</span>
            {demo.sound && <Volume2 className="h-4 w-4 shrink-0 text-zinc-500" aria-label="Plays sound" />}
            <span className="flex shrink-0 items-center text-[12.5px] font-medium tracking-normal text-zinc-500 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 -translate-x-1 group-focus-within:opacity-100 max-sm:hidden">
              Open
              <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </h3>
          <Rating id={demo.id} />
        </div>
        <p className="mt-1.5 text-[12px] font-medium uppercase tracking-[0.14em] text-zinc-400 transition-colors group-hover:text-zinc-300">
          {section.kind}
        </p>
      </Link>
    </article>
  );
}
