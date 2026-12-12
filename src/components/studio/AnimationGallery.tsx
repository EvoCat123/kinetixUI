"use client";

import { useMemo, type MouseEvent } from "react";
import Link from "next/link";
import { KinetixShader } from "@/components/KinetixShader";
import { Rating } from "@/components/Rating";
import { isNew, toShaderValues, type AnimationDef, type ShaderConfig } from "@/lib/animations";
import { stillValues, useHoverPlay } from "@/lib/hoverPlay";

/** A plain left click. Cmd, Ctrl, Shift and middle clicks are left to the browser, so "open in new tab" works. */
export function isPlainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

interface AnimationGalleryProps {
  animations: AnimationDef[];
  /** The ids to show; the rest are hidden but kept, so their canvases aren't rebuilt when a search is cleared. */
  visible?: Set<string>;
  /** Each animation's current look, so a card shows what was tuned. */
  configs: Record<string, ShaderConfig>;
  onOpen: (id: string) => void;
  /**
   * Whether the cards draw. Off while the grid is far off screen, so their WebGL canvases are freed for the
   * interactive components further down: browsers allow only about 16 on a page.
   */
  live?: boolean;
}

/** Every animation as a card with a preview that plays while hovered, three across on wide screens. */
export function AnimationGallery({ animations, visible, configs, onOpen, live = true }: AnimationGalleryProps) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
      {animations.map((anim) => (
        <li key={anim.id} hidden={visible ? !visible.has(anim.id) : undefined}>
          <AnimationCard anim={anim} config={configs[anim.id]} onOpen={onOpen} live={live} />
        </li>
      ))}
    </ul>
  );
}

function AnimationCard({
  anim,
  config,
  onOpen,
  live,
}: {
  anim: AnimationDef;
  config: ShaderConfig;
  onOpen: (id: string) => void;
  live: boolean;
}) {
  const { playing, bind } = useHoverPlay();
  const values = useMemo(() => {
    const v = toShaderValues(anim, config);
    return playing ? v : stillValues(v);
  }, [anim, config, playing]);

  return (
    <Link
      href={`/animations/${anim.id}/`}
      prefetch={false}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        onOpen(anim.id);
      }}
      {...bind}
      data-edge="box"
      className="group relative block rounded-[22px] border border-[#a78bfa]/[0.1] bg-[#18141d] p-2.5 outline-none transition-[border-color,background-color,transform] duration-200 ease-out hover:border-[#a78bfa]/[0.16] hover:bg-[#1c1722] focus-visible:ring-2 focus-visible:ring-white/40 active:scale-[0.985]"
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-[15px]" style={{ backgroundColor: config.bg }}>
        {live && <KinetixShader frag={anim.frag} values={values} className="absolute inset-0" />}
        {isNew(anim) && (
          <span className="absolute left-3 top-3 rounded-[7px] bg-[#3a2a6e]/90 px-2 py-[3px] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#cbbaff] backdrop-blur-sm">
            New
          </span>
        )}
      </div>
      <div className="px-2.5 pb-3 pt-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="min-w-0 truncate text-[18px] font-semibold tracking-[-0.01em] text-white">{anim.name}</h3>
          <Rating id={anim.id} />
        </div>
        <p className="mt-1.5 text-[12px] font-medium uppercase tracking-[0.14em] text-zinc-400 transition-colors group-hover:text-zinc-300">
          {anim.category}
        </p>
      </div>
    </Link>
  );
}
