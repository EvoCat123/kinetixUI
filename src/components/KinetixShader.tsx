"use client";

import type { CSSProperties } from "react";
import { useKinetixShader, type KxValues } from "@/lib/shaderRuntime";

interface KinetixShaderProps {
  /** Fragment shader. Changing it swaps the program on the same canvas, so no extra WebGL context is made. */
  frag: string;
  values: KxValues;
  className?: string;
  style?: CSSProperties;
}

/** Live preview of any kinetixUI shader. Runs the same code the copied component does. */
export function KinetixShader({ frag, values, className, style }: KinetixShaderProps) {
  const canvasRef = useKinetixShader(frag, values);
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ display: "block", width: "100%", height: "100%", backgroundColor: values.bg, ...style }}
    />
  );
}
