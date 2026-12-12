"use client";

import { useEffect, useMemo, useRef, type CSSProperties, type Ref } from "react";
import { buildFrag, toConfig, type BgPreset, type BgSettings } from "@/lib/lab/backgrounds";
import { startBackground, type BgConfig, type BgHandle } from "@/lib/lab/bgRuntime";

interface BackgroundCanvasProps {
  preset: BgPreset;
  settings: BgSettings;
  paused?: boolean;
  /** Resolution, 0.25–1. */
  scale?: number;
  className?: string;
  style?: CSSProperties;
  /** Gets the running background, for snapshots. */
  handleRef?: Ref<BgHandle | null>;
}

/** A Lab background, live. Changing settings eases the picture; changing the preset swaps its shader. */
export function BackgroundCanvas({ preset, settings, paused = false, scale = 1, className, style, handleRef }: BackgroundCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frag = useMemo(() => buildFrag(preset), [preset]);
  // The runtime reads this object every frame, so updates need no restart.
  const cfg = useRef<BgConfig>(toConfig(preset, settings, { paused, scale }));
  Object.assign(cfg.current, toConfig(preset, settings, { paused, scale }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bg = startBackground(canvas, frag, cfg.current);
    if (typeof handleRef === "function") handleRef(bg);
    else if (handleRef) (handleRef as { current: BgHandle | null }).current = bg;
    return () => {
      bg.stop();
      if (typeof handleRef === "function") handleRef(null);
      else if (handleRef) (handleRef as { current: BgHandle | null }).current = null;
    };
  }, [frag, handleRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ display: "block", width: "100%", height: "100%", backgroundColor: settings.colors[0], ...style }}
    />
  );
}
