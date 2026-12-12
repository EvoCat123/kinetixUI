"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import {
  Aperture,
  ArrowUpRight,
  Bot,
  Camera,
  Check,
  Code2,
  Copy,
  EyeOff,
  Gauge,
  Link2,
  Magnet,
  MousePointer2,
  Palette,
  Shapes,
  SlidersHorizontal,
  Sparkles,
  Thermometer,
} from "lucide-react";
import { KinetixShader } from "@/components/KinetixShader";
import { ANIMATIONS, defaultConfig, presetColors, toShaderValues, type AnimationDef } from "@/lib/animations";
import { KIT_DEMOS, KIT_SECTIONS } from "@/lib/kit";
import { SHAPE_LIBRARY } from "@/lib/lab/scene";
import { LAB_TEMPLATES } from "@/lib/lab/templates";
import { buildAiPrompt, buildShaderUsage } from "@/lib/shaderExport";
import { EASE } from "@/components/sectionKit";

/**
 * The homepage's showcase: six cards, each showing a part of the site working instead of describing it. The
 * animation picked in the first card is the one whose code the Copy card shows. Colours come from the scene on
 * show through the --a and --b1…--b3 variables set by HomeSections.
 */

/** Steps through 0…n-1 every `ms`, unless paused. Returns the index and a setter for hovering. */
function useCycle(n: number, ms: number, paused: boolean): [number, (i: number) => void] {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % n), ms);
    return () => window.clearInterval(id);
  }, [n, ms, paused]);
  return [i, setI];
}

/* ------------------------------------------------------------------------------------------------------- Card */

function Card({
  className = "",
  stage,
  title,
  count,
  body,
  href,
}: {
  className?: string;
  stage: ReactNode;
  title: string;
  count?: number;
  body: string;
  href?: string;
}) {
  const heading = (
    <>
      {count !== undefined && <span className="mr-1.5 tabular-nums">{count}</span>}
      {title}
    </>
  );
  return (
    <div
      className={`group/card relative h-[300px] overflow-hidden rounded-[22px] border border-white/[0.07] bg-[#100d13] shadow-[0_24px_60px_-36px_rgba(0,0,0,0.9)] transition-[border-color,box-shadow] duration-500 hover:border-white/[0.14] hover:shadow-[0_30px_70px_-36px_var(--a-30)] ${className}`}
    >
      {/* The live piece fills the card and fades out under the words, so the two overlap instead of stacking. */}
      <div className="absolute inset-x-0 top-0 h-[250px] [mask-image:linear-gradient(to_bottom,black_68%,transparent)]">{stage}</div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#100d13] via-[#100d13]/90 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 px-5 pb-[18px]">
        <h3 className="flex items-center gap-1.5 text-[17px] font-semibold tracking-[-0.02em] text-white">
          {href ? (
            <Link href={href} className="inline-flex items-center gap-1.5 hover:underline hover:decoration-white/30 hover:underline-offset-4">
              {heading}
              <ArrowUpRight className="h-4 w-4 text-zinc-500 transition-[transform,color] group-hover/card:-translate-y-px group-hover/card:translate-x-px group-hover/card:text-white" />
            </Link>
          ) : (
            heading
          )}
        </h3>
        <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-zinc-400">{body}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------- Animations */

/** The first two colours an animation draws with, for the dot on its name. */
function dotOf(a: AnimationDef): string {
  const { colors } = presetColors(a, a.defaultTheme);
  return `linear-gradient(135deg, ${colors[0]}, ${colors[1] ?? colors[0]})`;
}

function Pill({ a, active, onPick }: { a: AnimationDef; active: boolean; onPick: () => void }) {
  return (
    <Link
      href={`/animations/${a.id}/`}
      onPointerEnter={onPick}
      onFocus={onPick}
      className={`flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3.5 text-[14px] font-medium backdrop-blur-md transition-[background-color,border-color,color] duration-300 ${
        active
          ? "border-white/25 bg-white/[0.16] text-white"
          : "border-white/[0.07] bg-[#141118]/60 text-zinc-400 hover:border-white/15 hover:text-white"
      }`}
    >
      <span aria-hidden className="h-2.5 w-2.5 rounded-full ring-1 ring-black/30" style={{ background: dotOf(a) }} />
      {a.name}
    </Link>
  );
}

/** A row of names gliding sideways forever: the list twice, moved by half its width. */
function Marquee({ items, reverse, children }: { items: AnimationDef[]; reverse?: boolean; children: (a: AnimationDef, k: string) => ReactNode }) {
  return (
    <div className="flex overflow-hidden">
      <div
        className={`kx-marquee flex shrink-0 gap-2.5 pr-2.5 group-hover/stage:[animation-play-state:paused] ${reverse ? "[animation-direction:reverse]" : ""}`}
      >
        {[...items, ...items].map((a, i) => children(a, `${a.id}-${i}`))}
      </div>
    </div>
  );
}

function AnimationsStage({ pick, setPick }: { pick: number; setPick: (i: number) => void }) {
  const anim = ANIMATIONS[pick];
  const values = useMemo(() => toShaderValues(anim, defaultConfig(anim)), [anim]);
  const half = Math.ceil(ANIMATIONS.length / 2);
  const rows = [ANIMATIONS.slice(0, half), ANIMATIONS.slice(half)];

  return (
    <div className="group/stage absolute inset-0">
      {/* The picked animation, running for real behind the names. */}
      <KinetixShader frag={anim.frag} values={values} className="absolute inset-0 opacity-70" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_70%_at_50%_50%,rgba(13,11,16,0.55),rgba(13,11,16,0.15)_70%,transparent)]" />
      <div className="absolute inset-x-0 top-[52px] flex flex-col gap-2.5 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]">
        {rows.map((row, r) => (
          <Marquee key={r} items={row} reverse={r === 1}>
            {(a, k) => <Pill key={k} a={a} active={a.id === anim.id} onPick={() => setPick(ANIMATIONS.indexOf(a))} />}
          </Marquee>
        ))}
      </div>
      <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 font-mono text-[11px] text-white/75 backdrop-blur-md">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-[color:var(--a)] opacity-60 motion-reduce:hidden" />
          <span className="relative h-1.5 w-1.5 rounded-full bg-[color:var(--a)]" />
        </span>
        Live · {anim.name}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------------------- Interactive components */

/** A blank instant photo that develops into a moonlit hill while it is the one on show. */
function PolaroidTile({ on }: { on: boolean }) {
  return (
    <div className="flex h-[46px] w-[38px] flex-col rounded-[3px] bg-[#f4f1ea] p-[3px] pb-[9px] shadow-[0_4px_12px_rgba(0,0,0,0.5)]">
      <div className="relative flex-1 overflow-hidden rounded-[1px] bg-[#cfc9bd]">
        <div
          className="absolute inset-0 transition-opacity ease-out"
          style={{
            opacity: on ? 1 : 0,
            transitionDuration: on ? "2200ms" : "500ms",
            background:
              "radial-gradient(circle at 70% 30%, #fff8e6 0 12%, transparent 13%), radial-gradient(ellipse 90% 50% at 30% 105%, #1a0b16 60%, transparent 62%), linear-gradient(to bottom, #1a1230, var(--b2))",
          }}
        />
      </div>
    </div>
  );
}

/** A six-blade iris that opens while it is the one on show. */
function IrisTile({ on }: { on: boolean }) {
  return (
    <svg viewBox="-24 -24 48 48" className="h-[42px] w-[42px]">
      <defs>
        <clipPath id="kx-iris">
          <circle r="20" />
        </clipPath>
      </defs>
      <circle r="20" fill="var(--b1)" opacity="0.35" />
      <circle r="9" fill="#fff8e6" opacity={on ? 0.9 : 0} style={{ transition: "opacity 600ms" }} />
      <g clipPath="url(#kx-iris)">
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d="M0 0 L26 -6 L26 30 L-4 30 Z"
            fill={i % 2 ? "#2a2430" : "#332c3a"}
            stroke="#0d0b10"
            strokeWidth="0.8"
            style={{
              transform: `rotate(${i * 60}deg) translate(${on ? 11 : 1}px, 0) rotate(${on ? 24 : 0}deg)`,
              transition: "transform 900ms cubic-bezier(0.22,1,0.36,1)",
            }}
          />
        ))}
      </g>
      <circle r="20" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.2" />
    </svg>
  );
}

/** A thermal-camera glow that wanders while it is the one on show. */
function HeatTile({ on }: { on: boolean }) {
  return (
    <div className="relative h-[42px] w-[42px] overflow-hidden rounded-[10px] bg-[#101a48]">
      <div
        className={`absolute h-[46px] w-[46px] rounded-full ${on ? "kx-heat" : ""}`}
        style={{
          left: -2,
          top: -2,
          opacity: on ? 1 : 0.45,
          transition: "opacity 500ms",
          background:
            "radial-gradient(circle, #fffbd1 0%, #ffd23f 16%, #ff6b2c 34%, #c2187a 52%, #4b2bb8 72%, transparent 74%)",
        }}
      />
    </div>
  );
}

/** Iron filings turning to face a magnet that circles while it is the one on show. */
function FilingsTile({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!on || reduce) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setT((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, reduce]);
  const mx = 21 + Math.cos(t * 2.2) * 12;
  const my = 21 + Math.sin(t * 2.2) * 12;
  const cells = [];
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) {
      const cx = 5 + x * 8,
        cy = 5 + y * 8;
      const a = on ? (Math.atan2(my - cy, mx - cx) * 180) / Math.PI : 20 + x * 9;
      cells.push(
        <line
          key={`${x}-${y}`}
          x1={cx - 2.6}
          y1={cy}
          x2={cx + 2.6}
          y2={cy}
          stroke={on ? "#e4e4e7" : "#71717a"}
          strokeWidth="1.2"
          strokeLinecap="round"
          transform={`rotate(${a} ${cx} ${cy})`}
        />
      );
    }
  return (
    <svg viewBox="0 0 42 42" className="h-[42px] w-[42px]">
      {cells}
      {on && <circle cx={mx} cy={my} r="3" fill="var(--b2)" />}
    </svg>
  );
}

const KIT_TILES = [
  { icon: Camera, Tile: PolaroidTile },
  { icon: Aperture, Tile: IrisTile },
  { icon: Thermometer, Tile: HeatTile },
  { icon: Magnet, Tile: FilingsTile },
] as const;

function ComponentsStage() {
  const [hover, setHover] = useState<number | null>(null);
  const [auto] = useCycle(KIT_SECTIONS.length, 2600, hover !== null);
  const on = hover ?? auto;
  const section = KIT_SECTIONS[on];

  return (
    <div className="absolute inset-0 flex flex-col items-center pt-[64px]">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_40%,var(--a-10),transparent)]" />
      <div className="relative flex gap-2">
        {KIT_SECTIONS.map((s, i) => {
          const { Tile, icon: Icon } = KIT_TILES[i];
          const active = i === on;
          return (
            <Link
              key={s.id}
              href={`/components/${s.demos[0].id}/`}
              aria-label={s.kind}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className={`relative flex h-[56px] w-[56px] items-center justify-center rounded-[16px] border transition-[transform,background-color,border-color,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                active
                  ? "-translate-y-1.5 border-[color:var(--a-50)] bg-white/[0.08] shadow-[0_14px_40px_-10px_var(--a-50)]"
                  : "border-white/[0.08] bg-white/[0.035]"
              }`}
            >
              <Tile on={active} />
              <Icon
                aria-hidden
                className={`absolute -right-1.5 -top-1.5 h-5 w-5 rounded-full border border-white/10 bg-[#1b1720] p-[3px] text-zinc-300 transition-opacity duration-300 ${
                  active ? "opacity-100" : "opacity-0"
                }`}
              />
            </Link>
          );
        })}
      </div>
      <p key={section.id} className="kx-rise relative mt-5 text-[13px] font-medium text-zinc-300">
        {section.kind}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------------------------- Tune it live */

const CONTROLS = [
  { icon: Palette, label: "Every colour", note: "Pick each colour it draws with, or start from a preset" },
  { icon: Gauge, label: "Speed", note: "Slow it to a drift or speed it up" },
  { icon: MousePointer2, label: "Follows the cursor", note: "Every shader reacts to the pointer" },
  { icon: Link2, label: "Copy link", note: "A link that reopens your exact look" },
  { icon: Code2, label: "Copy component", note: "One .tsx file with your colours baked in" },
  { icon: Bot, label: "Copy for AI", note: "A ready prompt with setup steps and the code" },
  { icon: EyeOff, label: "Reduce motion", note: "Holds still for people who ask their device to" },
  { icon: Sparkles, label: "Presets", note: "Start from a look someone already tuned" },
];

function TuneStage() {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const [auto] = useCycle(CONTROLS.length, 2200, hover !== null);
  const on = hover ?? auto;
  // Two rings: four controls close in, four further out.
  const place = (i: number) => {
    const inner = i < 4;
    const r = inner ? 62 : 104;
    const a = ((inner ? i : i - 4) / 4) * Math.PI * 2 + (inner ? 0.4 : 1.1);
    return { inner, x: Math.cos(a) * r, y: Math.sin(a) * r * (inner ? 0.84 : 0.78) };
  };

  return (
    <div className="absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,var(--a-18),transparent_55%)]" />
      <div className="absolute left-1/2 top-[44%] h-0 w-0">
        {/* The orbits */}
        <svg aria-hidden viewBox="-120 -100 240 200" className="pointer-events-none absolute -left-[120px] -top-[100px] h-[200px] w-[240px] overflow-visible">
          <ellipse rx="62" ry="52" fill="none" stroke="rgba(255,255,255,0.07)" />
          <ellipse rx="104" ry="81" fill="none" stroke="rgba(255,255,255,0.07)" strokeDasharray="3 5" />
          {/* A spark running round each orbit */}
          {!reduce &&
            [
              { rx: 62, ry: 52, dur: "9s" },
              { rx: 104, ry: 81, dur: "16s" },
            ].map((o) => (
              <circle key={o.rx} r="2.2" fill="var(--a)" style={{ filter: "drop-shadow(0 0 4px var(--a))" }}>
                <animateMotion
                  dur={o.dur}
                  repeatCount="indefinite"
                  path={`M${o.rx} 0 A${o.rx} ${o.ry} 0 1 1 ${-o.rx} 0 A${o.rx} ${o.ry} 0 1 1 ${o.rx} 0`}
                />
              </circle>
            ))}
        </svg>
        {/* The centre: the controls panel itself */}
        <div className="absolute -left-8 -top-8 flex h-16 w-16 items-center justify-center rounded-[20px] border border-[color:var(--a-50)] bg-[#1b1720] shadow-[0_0_50px_var(--a-30),inset_0_1px_0_rgba(255,255,255,0.08)]">
          <SlidersHorizontal className={`h-6 w-6 text-[color:var(--a)] ${EASE}`} />
        </div>
        {CONTROLS.map((c, i) => {
          const p = place(i);
          const active = i === on;
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              aria-label={c.label}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              style={{ "--x": `${p.x}px`, "--y": `${p.y}px`, animationDelay: `${-i * 0.7}s` } as CSSProperties}
              className={`kx-bob absolute left-[var(--x)] top-[var(--y)] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border transition-[background-color,border-color,box-shadow,color] duration-300 ${
                p.inner ? "h-11 w-11" : "h-10 w-10"
              } ${
                active
                  ? "border-[color:var(--a-50)] bg-[#241e2b] text-white shadow-[0_0_24px_var(--a-30)]"
                  : "border-white/[0.08] bg-[#17141b] text-zinc-400"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
            </button>
          );
        })}
      </div>
      <span
        key={on}
        className="kx-rise absolute left-3 top-3 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[11.5px] font-medium text-white/80 backdrop-blur-md"
      >
        {CONTROLS[on].label}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------------- Lab */

/** A template's look in a few numbers: its colours (in order of first use) and how many shapes it has. */
const TEMPLATE_INFO = LAB_TEMPLATES.filter((t) => t.id !== "blank").map((t) => {
  const s = t.build();
  const colors = Array.from(new Set(JSON.stringify(s.shapes).match(/#[0-9a-fA-F]{6}/g) ?? [])).filter(
    (c) => !/^#(000000|111111|ffffff)$/i.test(c)
  );
  return { id: t.id, name: t.name, group: t.group, shapes: s.shapes.length, colors: colors.slice(0, 4), bg: s.bg.a };
});

function LabStage() {
  const rows = 4;
  const [hover, setHover] = useState<number | null>(null);
  const [auto] = useCycle(TEMPLATE_INFO.length, 1900, hover !== null);
  // A window of five rows that slides down the list as the highlight moves, so every template comes round.
  const start = Math.min(Math.max(0, (hover ?? auto) - 2), TEMPLATE_INFO.length - rows);
  const on = hover ?? auto;
  const view = TEMPLATE_INFO.slice(start, start + rows);

  return (
    <div className="absolute inset-0 flex flex-col gap-1.5 px-3 pt-12">
      <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-zinc-400">
        <Shapes className="h-3 w-3" /> {SHAPE_LIBRARY.length} shapes
      </span>
      <div className="flex flex-col gap-1.5">
        {view.map((t) => {
          const i = TEMPLATE_INFO.indexOf(t);
          const active = i === on;
          return (
            <Link
              key={t.id}
              href="/lab/"
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              className={`flex h-[34px] items-center gap-3 rounded-[10px] border px-3 transition-[background-color,border-color,opacity] duration-500 ${
                active ? "border-white/[0.12] bg-white/[0.07] opacity-100" : "border-transparent bg-white/[0.02] opacity-55"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-500 ${active ? "bg-[color:var(--a)]" : "bg-zinc-600"}`}
              />
              <span className="w-[118px] shrink-0 truncate text-[13px] text-zinc-100">{t.name}</span>
              <span className="flex h-1.5 flex-1 gap-1">
                {(t.colors.length ? t.colors : [t.bg]).map((c, k) => (
                  <span
                    key={k}
                    className="h-full rounded-full transition-[opacity,box-shadow] duration-500"
                    style={{
                      flex: 4 - k * 0.6,
                      background: c,
                      opacity: active ? 1 : 0.35,
                      boxShadow: active ? `0 0 10px ${c}` : "none",
                    }}
                  />
                ))}
              </span>
              <span className="w-[54px] shrink-0 text-right font-mono text-[10.5px] text-zinc-500">
                {t.shapes} {t.shapes === 1 ? "shape" : "shapes"}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------- Copy code */

/** Just enough colouring to read as code: keywords, strings, numbers and tags. */
function tint(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /("[^"]*")|\b(import|from|export|default|function|return)\b|(\{|\})|(\b\d+(?:\.\d+)?\b)|(<\/?[A-Za-z]+|\/?>)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index));
    const [tok] = m;
    const color = m[1]
      ? /^"#[0-9a-f]{6}"$/i.test(tok)
        ? null
        : "text-[color:var(--b1)]"
      : m[2]
        ? "text-[color:var(--b2)]"
        : m[3]
          ? "text-zinc-500"
          : m[4]
            ? "text-[color:var(--b3)]"
            : "text-white";
    if (color === null) {
      // A colour value: show a swatch of it before the string.
      out.push(
        <span key={m.index} className="text-[color:var(--b1)]">
          <span className="mr-1 inline-block h-2 w-2 rounded-[2px] align-middle ring-1 ring-white/20" style={{ background: tok.slice(1, -1) }} />
          {tok}
        </span>
      );
    } else out.push(<span key={m.index} className={color}>{tok}</span>);
    last = m.index + tok.length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

function CodeStage({ anim }: { anim: AnimationDef }) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<0 | 1>(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const id = window.setInterval(() => setTab((t) => (t ? 0 : 1)), 6500);
    return () => window.clearInterval(id);
  }, [held]);

  const cfg = useMemo(() => defaultConfig(anim), [anim]);
  const lines = useMemo(() => {
    if (tab === 0) return buildShaderUsage(anim, cfg).trimEnd().split("\n");
    // The prompt's opening: what to ask, then what it is.
    return buildAiPrompt(anim, cfg).split("\n").slice(0, 7);
  }, [anim, cfg, tab]);

  // Type the code in, a few characters a frame, each time the tab or the animation changes.
  const total = lines.join("\n").length;
  const [shown, setShown] = useState(total);
  const runKey = `${anim.id}-${tab}`;
  const lastRun = useRef("");
  useEffect(() => {
    if (reduce) {
      setShown(total);
      return;
    }
    if (lastRun.current === runKey) return;
    lastRun.current = runKey;
    setShown(0);
    let raf = 0;
    const step = () => {
      setShown((s) => {
        const n = Math.min(total, s + (tab === 0 ? 7 : 5));
        if (n < total) raf = requestAnimationFrame(step);
        return n;
      });
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [runKey, total, reduce, tab]);

  const starts = lines.reduce<number[]>((acc, l, i) => [...acc, i ? acc[i - 1] + lines[i - 1].length + 1 : 0], []);
  const done = shown >= total;

  return (
    <div
      className="absolute inset-0 flex flex-col"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      <div className="flex items-center gap-1 border-b border-white/[0.06] bg-white/[0.02] px-3 py-2">
        <span className="mr-2 flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        {[
          { label: "Hero.tsx", icon: Code2 },
          { label: "Prompt for AI", icon: Bot },
        ].map((t, i) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setTab(i as 0 | 1)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] transition-colors ${
              tab === i ? "bg-white/[0.08] text-white" : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
        <span
          className={`ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[12px] font-semibold transition-[background-color,color] duration-300 ${
            done ? "bg-[color:var(--a)] text-[color:var(--a-on)]" : "bg-white/[0.06] text-zinc-400"
          }`}
        >
          {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {done ? "Copied" : "Copy"}
        </span>
      </div>
      <div className="relative flex-1 overflow-hidden px-1 pt-2 font-mono text-[12px] leading-[19px] [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
        {lines.map((line, i) => {
          const from = starts[i];
          const visible = line.slice(0, Math.max(0, shown - from));
          // The caret sits on the line being typed.
          const caret = !done && shown >= from && shown <= from + line.length;
          return (
            <div key={`${runKey}-${i}`} className="flex">
              <span className="w-8 shrink-0 select-none pr-3 text-right text-zinc-700">{i + 1}</span>
              <span className={tab === 1 ? "whitespace-pre-wrap pr-4 text-zinc-300" : "whitespace-pre text-zinc-300"}>
                {tab === 0 ? tint(visible) : visible}
                {caret && <span className="ml-px inline-block h-[13px] w-[7px] translate-y-[2px] animate-pulse bg-[color:var(--a)]" />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- Frame rate */

/** This page's own frame rate, measured live, with the last few seconds of frame times as a line. */
function FrameStage() {
  const reduce = useReducedMotion();
  const [samples, setSamples] = useState<number[]>([]);
  useEffect(() => {
    if (reduce) return;
    const buf: number[] = [];
    let last = performance.now();
    let raf = 0;
    let since = 0;
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (dt < 250) buf.push(dt); // a hidden tab comes back with one huge gap: leave it out
      if (buf.length > 90) buf.shift();
      since += dt;
      if (since > 200) {
        since = 0;
        setSamples(buf.slice());
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  const avg = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 1000 / 60;
  const fps = Math.round(1000 / avg);
  const W = 300;
  const H = 90;
  const pts = samples.map((d, i) => {
    const x = (i / Math.max(1, samples.length - 1)) * W;
    const y = H - 10 - Math.min(1, Math.max(0, (d - 4) / 40)) * (H - 20);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = pts.length > 1 ? `M${pts.join(" L")}` : `M0,${H - 30} L${W},${H - 30}`;

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="px-5 pt-5">
        <p className="flex items-baseline gap-2">
          <span className="text-[64px] font-semibold leading-none tracking-[-0.05em] text-white tabular-nums">
            {reduce ? "—" : fps}
          </span>
          <span className="text-[15px] text-zinc-400">fps</span>
        </p>
        <p className="mt-1 font-mono text-[11px] text-zinc-600">{reduce ? "held still: reduced motion" : `${avg.toFixed(1)} ms a frame`}</p>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="mt-4 h-[96px] w-full">
        <defs>
          <linearGradient id="kx-fps-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--a)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--a)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.33, 0.66].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 4" />
        ))}
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#kx-fps-fill)" />
        <path d={line} fill="none" stroke="var(--a)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

/* --------------------------------------------------------------------------------------------------- Showcase */

export function Showcase() {
  const [pickHover, setPickHover] = useState<number | null>(null);
  const [pickAuto] = useCycle(ANIMATIONS.length, 4200, pickHover !== null);
  const pick = pickHover ?? pickAuto;
  const anim = ANIMATIONS[pick];

  return (
    <div className="mx-auto mt-12 grid max-w-[1120px] grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12" onPointerLeave={() => setPickHover(null)}>
      <Card
        className="md:col-span-2 lg:col-span-5"
        stage={<AnimationsStage pick={pick} setPick={setPickHover} />}
        count={ANIMATIONS.length}
        title="Animations"
        body="Point at a name and it runs right here."
        href="/components/"
      />
      <Card
        className="lg:col-span-3"
        stage={<ComponentsStage />}
        count={KIT_DEMOS.length}
        title="Interactive pieces"
        body="Photos, shutters, heat, magnets."
        href={`/components/#${KIT_SECTIONS[0].id}`}
      />
      <Card className="lg:col-span-4" stage={<TuneStage />} title="Tune every detail" body="Colours, speed, motion. A link keeps your look." />
      <Card
        className="lg:col-span-4"
        stage={<LabStage />}
        count={LAB_TEMPLATES.length}
        title="Lab templates"
        body={`${SHAPE_LIBRARY.length} shapes, copied as animated SVG.`}
        href="/lab/"
      />
      <Card
        className="md:col-span-2 lg:col-span-5"
        stage={<CodeStage anim={anim} />}
        title="Copy the code, or a prompt"
        body="One React file, or a ready prompt for your AI editor."
      />
      <Card className="md:col-span-2 lg:col-span-3" stage={<FrameStage />} title="Light on the page" body="On the GPU, paused off screen." />
    </div>
  );
}
