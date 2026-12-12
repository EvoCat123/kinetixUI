"use client";

import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import {
  KIND_SPECS,
  STAGE_H,
  STAGE_W,
  shapePath,
  type LabBackground,
  type LabScene,
  type LabShape,
  type Paint,
} from "@/lib/lab/scene";

/** Gradient ends for a w × h box drawn around (0, 0), along `angle` degrees. */
function linearEnds(angle: number, w: number, h: number) {
  const t = (angle * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const half = Math.abs(c * w) / 2 + Math.abs(s * h) / 2;
  return { x1: -c * half, y1: -s * half, x2: c * half, y2: s * half };
}

function PaintDef({ id, paint, w, h }: { id: string; paint: Paint; w: number; h: number }) {
  if (paint.type === "linear") {
    return (
      <linearGradient id={id} gradientUnits="userSpaceOnUse" {...linearEnds(paint.angle, w, h)}>
        <stop offset="0" stopColor={paint.a} />
        <stop offset="1" stopColor={paint.b} />
      </linearGradient>
    );
  }
  if (paint.type === "radial") {
    return (
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r={Math.max(w, h) / 2}>
        <stop offset="0" stopColor={paint.a} />
        <stop offset="1" stopColor={paint.b} />
      </radialGradient>
    );
  }
  return null;
}

const paintRef = (paint: Paint, id: string) =>
  paint.type === "none" ? "none" : paint.type === "solid" ? paint.a : `url(#${id})`;

const DASH = { solid: undefined, dashed: (w: number) => `${w * 3} ${w * 2}`, dotted: (w: number) => `0.1 ${w * 2}` };

/** One shape: moved into place, animated around its centre, then turned. */
export const ShapeNode = memo(function ShapeNode({
  shape: s,
  prefix,
  still,
  onPointerDown,
}: {
  shape: LabShape;
  prefix: string;
  still?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>, id: string) => void;
}) {
  if (s.hidden) return null;
  const spec = KIND_SPECS[s.kind];
  const gid = `${prefix}-p-${s.id}`;
  const fid = `${prefix}-f-${s.id}`;
  const paint = paintRef(s.fill, gid);
  const hasFilter = s.blur > 0 || s.glow > 0 || s.shadow > 0;
  const lineWidth = Math.max(1, s.strokeWidth);
  const dash = s.dash === "solid" ? undefined : DASH[s.dash](spec.open ? lineWidth : Math.max(1, s.strokeWidth));
  const anim = s.anim.kind !== "none" && !still;
  const animStyle = anim
    ? ({
        "--d": `${(4 / Math.max(0.05, s.anim.speed)).toFixed(2)}s`,
        "--dl": `${s.anim.delay}s`,
        "--a": s.anim.amount,
        "--dir": s.anim.reverse ? "reverse" : "normal",
      } as CSSProperties)
    : undefined;

  return (
    <g
      transform={`translate(${Math.round(s.x * 10) / 10} ${Math.round(s.y * 10) / 10})`}
      opacity={s.opacity < 1 ? s.opacity : undefined}
      style={s.blend !== "normal" ? { mixBlendMode: s.blend } : undefined}
      data-shape={s.id}
      onPointerDown={onPointerDown ? (e) => onPointerDown(e, s.id) : undefined}
    >
      {(s.fill.type === "linear" || s.fill.type === "radial" || hasFilter) && (
        <defs>
          <PaintDef id={gid} paint={s.fill} w={s.w} h={s.h} />
          {hasFilter && (
            <filter id={fid} x="-75%" y="-75%" width="250%" height="250%" colorInterpolationFilters="sRGB">
              {s.blur > 0 && <feGaussianBlur stdDeviation={s.blur} />}
              {s.shadow > 0 && (
                <feDropShadow dx="0" dy={s.shadow * 0.5} stdDeviation={s.shadow * 0.6} floodColor="#000" floodOpacity="0.45" />
              )}
              {s.glow > 0 && <feDropShadow dx="0" dy="0" stdDeviation={s.glow} floodColor={s.glowColor} floodOpacity="0.95" />}
            </filter>
          )}
        </defs>
      )}
      <g className={anim ? `lab-anim lab-${s.anim.kind}` : undefined} style={animStyle}>
        <g transform={s.rotation ? `rotate(${Math.round(s.rotation * 10) / 10})` : undefined} filter={hasFilter ? `url(#${fid})` : undefined}>
          {spec.open ? (
            <path
              d={shapePath(s)}
              fill="none"
              stroke={paint}
              strokeWidth={lineWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={dash}
            />
          ) : (
            <path
              d={shapePath(s)}
              fill={paint}
              fillRule="evenodd"
              stroke={s.strokeWidth > 0 ? s.stroke : undefined}
              strokeWidth={s.strokeWidth > 0 ? s.strokeWidth : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={s.strokeWidth > 0 ? dash : undefined}
            />
          )}
        </g>
      </g>
    </g>
  );
});

function PatternTile({ bg }: { bg: LabBackground }) {
  const z = bg.patternSize;
  const c = bg.patternColor;
  switch (bg.pattern) {
    case "grid":
      return <path d={`M${z} 0H0V${z}`} fill="none" stroke={c} strokeWidth="1.5" />;
    case "dots":
      return <circle cx={z / 2} cy={z / 2} r={Math.max(1.5, z / 14)} fill={c} />;
    case "lines":
      return <path d={`M0 ${z / 2}H${z}`} stroke={c} strokeWidth="1.5" />;
    case "diagonal":
      return <path d={`M0 ${z}L${z} 0M${-z / 2} ${z / 2}L${z / 2} ${-z / 2}M${z / 2} ${z * 1.5}L${z * 1.5} ${z / 2}`} stroke={c} strokeWidth={z / 5} />;
    case "checker":
      return (
        <>
          <rect width={z / 2} height={z / 2} fill={c} />
          <rect x={z / 2} y={z / 2} width={z / 2} height={z / 2} fill={c} />
        </>
      );
    default:
      return null;
  }
}

export function Background({ bg, prefix }: { bg: LabBackground; prefix: string }) {
  const gid = `${prefix}-bg`;
  const fill =
    bg.type === "solid" ? bg.a : `url(#${gid})`;
  return (
    <g data-bg="">
      <defs>
        {bg.type === "linear" && (
          <linearGradient
            id={gid}
            gradientUnits="userSpaceOnUse"
            {...(() => {
              const e = linearEnds(bg.angle, STAGE_W, STAGE_H);
              return { x1: e.x1 + STAGE_W / 2, y1: e.y1 + STAGE_H / 2, x2: e.x2 + STAGE_W / 2, y2: e.y2 + STAGE_H / 2 };
            })()}
          >
            <stop offset="0" stopColor={bg.a} />
            <stop offset="1" stopColor={bg.b} />
          </linearGradient>
        )}
        {bg.type === "radial" && (
          <radialGradient id={gid} gradientUnits="userSpaceOnUse" cx={STAGE_W / 2} cy={STAGE_H / 2} r={STAGE_W * 0.6}>
            <stop offset="0" stopColor={bg.a} />
            <stop offset="1" stopColor={bg.b} />
          </radialGradient>
        )}
        {bg.pattern !== "none" && (
          <pattern id={`${gid}-pat`} width={bg.patternSize} height={bg.patternSize} patternUnits="userSpaceOnUse">
            <PatternTile bg={bg} />
          </pattern>
        )}
        {bg.vignette > 0 && (
          <radialGradient id={`${gid}-vig`} cx="50%" cy="50%" r="75%">
            <stop offset="0.45" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity={bg.vignette} />
          </radialGradient>
        )}
      </defs>
      <rect width={STAGE_W} height={STAGE_H} fill={fill} />
      {bg.pattern !== "none" && (
        <rect width={STAGE_W} height={STAGE_H} fill={`url(#${gid}-pat)`} opacity={bg.patternOpacity} />
      )}
    </g>
  );
}

/** The vignette goes over every shape, so it is drawn last. */
export function Vignette({ bg, prefix }: { bg: LabBackground; prefix: string }) {
  if (bg.vignette <= 0) return null;
  return <rect width={STAGE_W} height={STAGE_H} fill={`url(#${prefix}-bg-vig)`} pointerEvents="none" />;
}

export function adjustFilter(scene: LabScene): string | undefined {
  const a = scene.adjust;
  const parts: string[] = [];
  if (a.hue) parts.push(`hue-rotate(${a.hue}deg)`);
  if (a.saturation !== 1) parts.push(`saturate(${a.saturation})`);
  if (a.brightness !== 1) parts.push(`brightness(${a.brightness})`);
  if (a.contrast !== 1) parts.push(`contrast(${a.contrast})`);
  return parts.length ? parts.join(" ") : undefined;
}

interface SceneSvgProps {
  scene: LabScene;
  /** Keeps ids apart when several scenes are on one page. */
  prefix: string;
  still?: boolean;
  className?: string;
  svgRef?: Ref<SVGSVGElement>;
  onShapePointerDown?: (e: React.PointerEvent<SVGGElement>, id: string) => void;
  onBackgroundPointerDown?: (e: React.PointerEvent<SVGGElement>) => void;
  /** Drawn on top, for the editor's selection box and handles. */
  children?: ReactNode;
  label?: string;
}

/** A whole scene as one SVG, the size of the stage. */
export function SceneSvg({
  scene,
  prefix,
  still,
  className,
  svgRef,
  onShapePointerDown,
  onBackgroundPointerDown,
  children,
  label,
}: SceneSvgProps) {
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ filter: adjustFilter(scene) }}
      role="img"
      aria-label={label}
    >
      <g onPointerDown={onBackgroundPointerDown}>
        <Background bg={scene.bg} prefix={prefix} />
      </g>
      {scene.shapes.map((s) => (
        <ShapeNode key={s.id} shape={s} prefix={prefix} still={still} onPointerDown={onShapePointerDown} />
      ))}
      <Vignette bg={scene.bg} prefix={prefix} />
      {children}
    </svg>
  );
}
