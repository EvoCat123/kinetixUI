"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Copy,
  GitBranch,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { GradientWaves } from "@/components/GradientWaves";
import { buildComponentSource, buildUsageSnippet, type WaveConfig } from "@/lib/exportCode";
import { copyText } from "@/lib/copyText";
import { THEME_MAP, ThemeId, WAVE_THEMES } from "@/lib/themes";

type CodeTab = "component" | "usage";
type CopyTarget = "tab" | "howto";

/** One line of the Hero.tsx preview: line number + indented code. */
function CodeLine({ n, indent = 0, children }: { n: number; indent?: number; children?: ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="w-5 shrink-0 select-none text-right text-zinc-600">{n}</span>
      <span className="min-w-0 break-words" style={{ paddingLeft: `${indent}ch` }}>
        {children}
      </span>
    </div>
  );
}

/** A hex value in the Hero.tsx preview that opens a colour picker when tapped. */
function ColorChip({ hex, onChange, label }: { hex: string; onChange: (v: string) => void; label: string }) {
  return (
    <label
      title={`Change ${label}`}
      className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-white/10"
    >
      <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} className="sr-only" />
      <span className="inline-block h-2.5 w-2.5 rounded-[2px] ring-1 ring-white/30" style={{ backgroundColor: hex }} />
      <span className="text-zinc-100 underline decoration-white/30 decoration-dotted underline-offset-4">
        &quot;{hex}&quot;
      </span>
    </label>
  );
}

function Value({ children }: { children: ReactNode }) {
  return (
    <span className="text-zinc-100 underline decoration-white/30 decoration-dotted underline-offset-4">
      {children}
    </span>
  );
}

export default function HomePage() {
  const [activeId, setActiveId] = useState<ThemeId>("halos");
  const [bg, setBg] = useState(THEME_MAP.halos.bg);
  const [colors, setColors] = useState<[string, string, string]>([...THEME_MAP.halos.colors]);
  const [amplitude, setAmplitude] = useState(THEME_MAP.halos.amplitude);
  const [swell, setSwell] = useState(THEME_MAP.halos.swell);
  const [lightAngle, setLightAngle] = useState(THEME_MAP.halos.lightAngle);
  const [speed, setSpeed] = useState(THEME_MAP.halos.speed);

  const [codeTab, setCodeTab] = useState<CodeTab>("usage");
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [glow, setGlow] = useState(false);
  const tunerRef = useRef<HTMLDivElement | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const glowTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(copyTimer.current);
      clearTimeout(glowTimer.current);
    },
    []
  );

  const selectTheme = (id: ThemeId) => {
    const t = THEME_MAP[id];
    setActiveId(id);
    setBg(t.bg);
    setColors([...t.colors]);
    setAmplitude(t.amplitude);
    setSwell(t.swell);
    setLightAngle(t.lightAngle);
    setSpeed(t.speed);
  };

  const updateColor = (idx: 0 | 1 | 2, hex: string) => {
    setColors((prev) => {
      const next: [string, string, string] = [...prev];
      next[idx] = hex;
      return next;
    });
  };

  const activeTheme = THEME_MAP[activeId];
  const isModified =
    colors[0].toLowerCase() !== activeTheme.colors[0].toLowerCase() ||
    colors[1].toLowerCase() !== activeTheme.colors[1].toLowerCase() ||
    colors[2].toLowerCase() !== activeTheme.colors[2].toLowerCase() ||
    bg.toLowerCase() !== activeTheme.bg.toLowerCase() ||
    amplitude !== activeTheme.amplitude ||
    swell !== activeTheme.swell ||
    lightAngle !== activeTheme.lightAngle ||
    speed !== activeTheme.speed;

  const config: WaveConfig = useMemo(
    () => ({ bg, colors, amplitude, swell, lightAngle, speed }),
    [bg, colors, amplitude, swell, lightAngle, speed]
  );
  const componentSource = useMemo(() => buildComponentSource(config), [config]);
  const usageSnippet = useMemo(() => buildUsageSnippet(config), [config]);

  const copy = async (text: string, target: CopyTarget) => {
    const ok = await copyText(text);
    if (!ok) return;
    clearTimeout(copyTimer.current);
    setCopied(target);
    copyTimer.current = setTimeout(() => setCopied(null), 1800);
  };

  /** Scroll the always-open tuner into view and make it glow briefly. */
  const focusTuner = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tunerRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    clearTimeout(glowTimer.current);
    setGlow(true);
    glowTimer.current = setTimeout(() => setGlow(false), 1800);
  };

  return (
    <div className="relative min-h-screen bg-[#09090B] text-zinc-100">
      {/* Subtle top-right micro dot-matrix texture */}
      <div
        className="pointer-events-none fixed right-0 top-0 h-[420px] w-[520px] kinetix-dots opacity-45"
        style={{
          maskImage: "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
        }}
      />

      {/* Minimal Studio Navbar */}
      <header className="relative z-20 mx-auto flex max-w-[1220px] items-center justify-between px-5 py-5 sm:px-8">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] transition-colors duration-500"
              style={{ boxShadow: `0 0 18px ${colors[1]}44` }}
            >
              <Sparkles className="h-3.5 w-3.5" style={{ color: colors[1] }} />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-white">kinetixUI</span>
          </div>

          <nav className="hidden items-center gap-5 text-[13px] text-zinc-400 sm:flex">
            <span className="text-zinc-600">/</span>
            <button type="button" onClick={focusTuner} className="transition-colors hover:text-white">
              Studio
            </button>
            <span className="flex items-center gap-1.5 text-zinc-400">
              Themes
              <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">5</span>
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="https://github.com/EvoCat123/kinetixUI"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>GitHub</span>
          </a>
          <button
            type="button"
            onClick={focusTuner}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-black transition-all hover:brightness-110 active:scale-[0.97]"
            style={{ backgroundColor: colors[1] }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Tune Colors</span>
          </button>
        </div>
      </header>

      {/* Main Editorial Hero */}
      <main className="relative z-10 mx-auto max-w-[1220px] px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 text-xs text-zinc-300">
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-black">Live</span>
              <span>5 Signature Shaders · Live Color Tuner</span>
              <ArrowRight className="h-3 w-3 text-zinc-500" />
            </div>

            <h1 className="text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-white sm:text-[56px]">
              Animated components for
              <br />
              websites people remember.
            </h1>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={focusTuner}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-medium text-black transition-transform hover:bg-zinc-200 active:scale-[0.98]"
              >
                Customize colors
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="https://github.com/EvoCat123/kinetixUI"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
              >
                Star on GitHub
              </a>
            </div>
          </div>

          <p className="max-w-xs text-[13.5px] leading-relaxed text-zinc-400 lg:pb-1">
            Sculpted WebGL motion and live color presets across{" "}
            <span className="text-zinc-200">Aurora, Ocean, Halos, Penitentes,</span> and{" "}
            <span className="text-zinc-200">Obsidian</span>. Tune them yourself, then copy a component that
            works the moment you paste it.
          </p>
        </div>

        {/* Centerpiece Live WebGL Showcase Frame */}
        <div className="relative mt-9 overflow-hidden rounded-[22px] border border-white/[0.09] bg-[#0B0B0F] shadow-[0_30px_110px_rgba(0,0,0,0.85)]">
          <GradientWaves
            bg={bg}
            colors={colors}
            amplitude={amplitude}
            swell={swell}
            lightAngle={lightAngle}
            speed={speed}
            className="absolute inset-0"
          />

          {/* Floating Frosted Glass Workspace Grid */}
          <div className="relative z-10 grid min-h-[540px] grid-cols-1 items-start gap-5 p-5 sm:p-8 lg:grid-cols-[1.18fr_0.82fr] lg:items-center lg:gap-7 lg:p-11">
            {/* Left Floating Card: code with two tabs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="min-w-0 overflow-hidden rounded-2xl border border-white/[0.11] bg-[#120F12]/72 shadow-[0_24px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-2.5 py-1.5">
                <div role="tablist" aria-label="Code files" className="flex items-center gap-1">
                  {(
                    [
                      ["usage", "Hero.tsx"],
                      ["component", "GradientWaves.tsx"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={codeTab === id}
                      onClick={() => setCodeTab(id)}
                      className={`min-h-[36px] whitespace-nowrap rounded-lg px-2 font-mono text-[11px] transition-colors sm:px-2.5 active:scale-[0.97] ${
                        codeTab === id
                          ? "bg-white/[0.1] text-white"
                          : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copy(codeTab === "component" ? componentSource : usageSnippet, "tab")}
                  aria-label={copied === "tab" ? "Copied" : `Copy ${codeTab === "component" ? "GradientWaves.tsx" : "Hero.tsx"}`}
                  className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 font-mono text-[11px] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white active:scale-[0.97] sm:px-2.5"
                >
                  {copied === "tab" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="hidden sm:inline">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Copy</span>
                    </>
                  )}
                </button>
              </div>

              {codeTab === "component" ? (
                <pre className="max-h-[420px] overflow-auto px-5 py-4 font-mono text-[12px] leading-[1.7] text-zinc-300">
                  {componentSource}
                </pre>
              ) : (
                <div className="px-4 py-5 font-mono text-[12.5px] leading-[1.8] text-zinc-300 sm:px-5 sm:text-[13px]">
                  <CodeLine n={1}>
                    <span className="text-zinc-400">import</span> {"{ "}
                    <span className="text-white">GradientWaves</span>
                    {" }"} <span className="text-zinc-400">from</span> &quot;./GradientWaves&quot;;
                  </CodeLine>
                  <CodeLine n={2} />
                  <CodeLine n={3}>
                    <span className="text-zinc-400">export default function</span>{" "}
                    <span className="text-white">Hero</span>() {"{"}
                  </CodeLine>
                  <CodeLine n={4} indent={2}>
                    <span className="text-zinc-400">return</span> (
                  </CodeLine>
                  <CodeLine n={5} indent={4}>
                    <span className="text-white">&lt;section</span>{" "}
                    <span className="text-zinc-400">style</span>
                    {'={{ position: "relative", height: "100vh" }}'}
                    <span className="text-white">&gt;</span>
                  </CodeLine>
                  <CodeLine n={6} indent={6}>
                    <span className="text-white">&lt;GradientWaves</span>
                  </CodeLine>
                  <CodeLine n={7} indent={8}>
                    <span className="text-zinc-400">bg</span>=
                    <ColorChip hex={bg} onChange={setBg} label="the background colour" />
                  </CodeLine>
                  <CodeLine n={8} indent={8}>
                    <span className="inline-flex flex-wrap items-center gap-x-1">
                      <span className="text-zinc-400">colors</span>
                      <span className="text-zinc-400">={"{["}</span>
                      {colors.map((hex, i) => (
                        <span key={i} className="inline-flex items-center">
                          <ColorChip
                            hex={hex}
                            onChange={(v) => updateColor(i as 0 | 1 | 2, v)}
                            label={`wave colour ${i + 1}`}
                          />
                          {i < 2 && <span className="text-zinc-500">,</span>}
                        </span>
                      ))}
                      <span className="text-zinc-400">{"]}"}</span>
                    </span>
                  </CodeLine>
                  <CodeLine n={9} indent={8}>
                    <span className="text-zinc-400">amplitude</span>={"{"}
                    <Value>{amplitude.toFixed(1)}</Value>
                    {"}"}
                  </CodeLine>
                  <CodeLine n={10} indent={8}>
                    <span className="text-zinc-400">swell</span>={"{"}
                    <Value>{Math.round(swell)}</Value>
                    {"}"}
                  </CodeLine>
                  <CodeLine n={11} indent={8}>
                    <span className="text-zinc-400">lightAngle</span>={"{"}
                    <Value>{Math.round(lightAngle)}</Value>
                    {"}"}
                  </CodeLine>
                  <CodeLine n={12} indent={8}>
                    <span className="text-zinc-400">speed</span>={"{"}
                    <Value>{speed.toFixed(2)}</Value>
                    {"}"}
                  </CodeLine>
                  <CodeLine n={13} indent={6}>
                    <span className="text-white">/&gt;</span>
                  </CodeLine>
                  <CodeLine n={14} indent={4}>
                    <span className="text-white">&lt;/section&gt;</span>
                  </CodeLine>
                  <CodeLine n={15} indent={2}>
                    );
                  </CodeLine>
                  <CodeLine n={16}>{"}"}</CodeLine>
                </div>
              )}
            </motion.div>

            {/* Right Column: How to use + Presets & always-open tuner */}
            <div className="flex min-w-0 flex-col gap-5">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.06 }}
                className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#121015]/78 shadow-[0_20px_60px_rgba(0,0,0,0.5)] backdrop-blur-xl"
              >
                <div className="border-b border-white/[0.07] px-4 py-2.5 text-center font-mono text-[11px] text-zinc-400">
                  How to use
                </div>
                <ol className="space-y-3 px-4 py-3.5 text-[13px] text-zinc-300">
                  <li className="flex items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-mono text-[10px] text-zinc-300">
                      1
                    </span>
                    <span className="min-w-0 flex-1">
                      Copy <code className="font-mono text-[12px] text-white">GradientWaves.tsx</code> into your
                      project
                    </span>
                    <button
                      type="button"
                      onClick={() => copy(componentSource, "howto")}
                      className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 font-mono text-[11px] text-zinc-300 transition-colors hover:border-white/20 hover:text-white active:scale-[0.97]"
                    >
                      {copied === "howto" ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          Copy file
                        </>
                      )}
                    </button>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-mono text-[10px] text-zinc-300">
                      2
                    </span>
                    <span className="min-w-0 flex-1">
                      Use it like{" "}
                      <button
                        type="button"
                        onClick={() => setCodeTab("usage")}
                        className="font-mono text-[12px] text-white underline decoration-white/30 decoration-dotted underline-offset-4 hover:decoration-white"
                      >
                        Hero.tsx
                      </button>
                    </span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.08] font-mono text-[10px] text-zinc-300">
                      3
                    </span>
                    <span className="min-w-0 flex-1">Give the box around it a height — it fills its parent</span>
                  </li>
                </ol>
                <div className="border-t border-white/[0.07] px-4 py-2.5 font-mono text-[10.5px] text-zinc-500">
                  Needs only React · works in Next.js and Vite
                </div>
              </motion.div>

              {/* Presets + always-open colour & wave tuner */}
              <motion.div
                ref={tunerRef}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.12 }}
                className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#141013]/82 backdrop-blur-xl transition-shadow duration-500"
                style={{
                  boxShadow: glow
                    ? `0 0 0 2px ${colors[1]}, 0 0 48px ${colors[1]}66`
                    : "0 24px 70px rgba(0,0,0,0.6)",
                }}
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <span className="w-12" />
                  <span className="font-mono text-[11px] text-zinc-400">Presets</span>
                  <div className="flex w-12 justify-end">
                    {isModified && (
                      <button
                        type="button"
                        onClick={() => selectTheme(activeId)}
                        title="Reset theme"
                        aria-label="Reset theme"
                        className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1 p-2.5">
                  {WAVE_THEMES.map((theme) => {
                    const isActive = activeId === theme.id;
                    const rowColors = isActive ? colors : theme.colors;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => selectTheme(theme.id)}
                        className={`relative flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          isActive ? "text-white" : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-preset-row"
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.09]"
                          />
                        )}

                        <div className="relative z-10 flex items-center gap-3">
                          <span className="flex items-center -space-x-1">
                            {rowColors.map((hex, i) => (
                              <span
                                key={i}
                                className="h-3.5 w-3.5 rounded-full ring-1 ring-black/60"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          <span className="text-[13px] font-medium">{theme.name}</span>
                        </div>

                        <span className="relative z-10 whitespace-nowrap font-mono text-[11px] text-zinc-500">
                          amp {(isActive ? amplitude : theme.amplitude).toFixed(1)} · swell{" "}
                          {Math.round(isActive ? swell : theme.swell)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-white/[0.07] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
                    Customize {activeTheme.name} colors &amp; waves
                  </div>

                  <div className="mt-3.5 space-y-3.5 pt-1">
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "Base", val: bg, onChange: setBg },
                        { label: "Deep", val: colors[0], onChange: (v: string) => updateColor(0, v) },
                        { label: "Mid", val: colors[1], onChange: (v: string) => updateColor(1, v) },
                        { label: "Crest", val: colors[2], onChange: (v: string) => updateColor(2, v) },
                      ].map((slot) => (
                        <label
                          key={slot.label}
                          className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/35 p-2 transition-colors hover:border-white/20"
                        >
                          <input
                            type="color"
                            value={slot.val}
                            onChange={(e) => slot.onChange(e.target.value)}
                            className="sr-only"
                          />
                          <span className="h-5 w-full rounded-md ring-1 ring-white/20" style={{ backgroundColor: slot.val }} />
                          <span className="font-mono text-[9.5px] uppercase text-zinc-400">{slot.label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                      {[
                        { label: "AMPLITUDE", value: amplitude, show: amplitude.toFixed(1), min: 1, max: 4.5, step: 0.1, set: setAmplitude },
                        { label: "SWELL", value: swell, show: String(Math.round(swell)), min: 15, max: 60, step: 1, set: setSwell },
                        { label: "LIGHT ANGLE", value: lightAngle, show: `${Math.round(lightAngle)}°`, min: 0, max: 360, step: 1, set: setLightAngle },
                        { label: "SPEED", value: speed, show: speed.toFixed(2), min: 0.05, max: 0.8, step: 0.01, set: setSpeed },
                      ].map((s) => (
                        <label key={s.label} className="block space-y-1">
                          <span className="flex justify-between font-mono text-[10px] text-zinc-400">
                            <span>{s.label}</span>
                            <span className="text-zinc-200">{s.show}</span>
                          </span>
                          <input
                            type="range"
                            min={s.min}
                            max={s.max}
                            step={s.step}
                            value={s.value}
                            onChange={(e) => s.set(Number(e.target.value))}
                            className="kx-slider w-full"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
