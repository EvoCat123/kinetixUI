"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  GitBranch,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { GradientWavesCanvas } from "@/components/GradientWavesCanvas";
import { THEME_MAP, ThemeId, WAVE_THEMES } from "@/lib/themes";

export default function HomePage() {
  const [activeId, setActiveId] = useState<ThemeId>("halos");
  const [bg, setBg] = useState(THEME_MAP.halos.bg);
  const [colors, setColors] = useState<[string, string, string]>([
    ...THEME_MAP.halos.colors,
  ]);
  const [amplitude, setAmplitude] = useState(THEME_MAP.halos.amplitude);
  const [swell, setSwell] = useState(THEME_MAP.halos.swell);
  const [lightAngle, setLightAngle] = useState(THEME_MAP.halos.lightAngle);
  const [speed, setSpeed] = useState(THEME_MAP.halos.speed);

  const [showControls, setShowControls] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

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

  const cliSnippet = `npx kinetixui@latest add gradient-waves --theme ${activeId}`;

  const jsxCode = `import GradientWaves from './GradientWaves';

export default function Hero() {
  return (
    <GradientWaves
      theme="${activeId}"
      waveColors={["${colors[0]}", "${colors[1]}", "${colors[2]}"]}
      amplitude={${amplitude.toFixed(1)}}
      swell={${Math.round(swell)}}
      lightAngle={${Math.round(lightAngle)}}
      speed={${speed.toFixed(2)}}
    />
  );
}`;

  const copyText = async (text: string, which: "cmd" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "cmd") {
        setCopiedCmd(true);
        setTimeout(() => setCopiedCmd(false), 1800);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      }
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="relative min-h-screen bg-[#09090B] text-zinc-100">
      {/* Subtle top-right micro dot-matrix texture */}
      <div
        className="pointer-events-none fixed right-0 top-0 h-[420px] w-[520px] kinetix-dots opacity-45"
        style={{
          maskImage:
            "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at 75% 20%, black 0%, transparent 72%)",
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
            <span className="text-[15px] font-semibold tracking-tight text-white">
              kinetixUI
            </span>
          </div>

          <nav className="hidden items-center gap-5 text-[13px] text-zinc-400 sm:flex">
            <span className="text-zinc-600">/</span>
            <button
              type="button"
              onClick={() => setShowControls((v) => !v)}
              className="transition-colors hover:text-white"
            >
              Studio
            </button>
            <span className="flex items-center gap-1.5 text-zinc-400">
              Themes
              <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                5
              </span>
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
            onClick={() => setShowControls((v) => !v)}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-black transition-all hover:brightness-110"
            style={{ backgroundColor: colors[1] }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{showControls ? "Hide Tuner" : "Tune Colors"}</span>
          </button>
        </div>
      </header>

      {/* Main Editorial Hero */}
      <main className="relative z-10 mx-auto max-w-[1220px] px-5 pb-16 pt-6 sm:px-8 sm:pt-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-3 text-xs text-zinc-300">
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-black">
                Live
              </span>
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
                onClick={() => setShowControls(true)}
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
            <span className="text-zinc-200">
              Aurora, Ocean, Halos, Penitentes,
            </span>{" "}
            and <span className="text-zinc-200">Obsidian</span>. Tune them
            yourself, or export straight into your app.
          </p>
        </div>

        {/* Centerpiece Live WebGL Showcase Frame */}
        <div className="relative mt-9 overflow-hidden rounded-[22px] border border-white/[0.09] bg-[#0B0B0F] shadow-[0_30px_110px_rgba(0,0,0,0.85)]">
          {/* Live GPU Sculpted Gradient Waves Canvas */}
          <GradientWavesCanvas
            bg={bg}
            colors={colors}
            amplitude={amplitude}
            swell={swell}
            lightAngle={lightAngle}
            speed={speed}
            className="absolute inset-0 h-full w-full"
          />

          {/* Floating Frosted Glass Workspace Grid */}
          <div className="relative z-10 grid min-h-[540px] grid-cols-1 items-start gap-5 p-5 sm:p-8 lg:grid-cols-[1.18fr_0.82fr] lg:items-center lg:gap-7 lg:p-11">
            {/* Left Floating Card: Live Hero.tsx Code Preview */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#120F12]/72 shadow-[0_24px_70px_rgba(0,0,0,0.55)] backdrop-blur-xl"
            >
              <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                <span className="w-12" />
                <span className="font-mono text-[11px] text-zinc-400">
                  Hero.tsx
                </span>
                <button
                  type="button"
                  onClick={() => copyText(jsxCode, "code")}
                  className="flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <div className="overflow-x-auto px-5 py-5 font-mono text-[12.5px] leading-[1.8] text-zinc-300 sm:text-[13px]">
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">1</span>
                  <span>
                    <span className="text-zinc-400">import</span>{" "}
                    <span className="text-white">GradientWaves</span>{" "}
                    <span className="text-zinc-400">from</span>{" "}
                    <span className="text-zinc-300">&apos;./GradientWaves&apos;</span>;
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">2</span>
                  <span />
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">3</span>
                  <span>
                    <span className="text-zinc-400">export default function</span>{" "}
                    <span className="text-white">Hero</span>() {"{"}
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">4</span>
                  <span className="pl-4">
                    <span className="text-zinc-400">return</span> (
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">5</span>
                  <span className="pl-8 text-white">&lt;GradientWaves</span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">6</span>
                  <span className="pl-12">
                    <span className="text-zinc-400">theme</span>=
                    <span className="text-zinc-100">&quot;{activeId}&quot;</span>
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">7</span>
                  <span className="pl-12 flex flex-wrap items-center gap-1">
                    <span className="text-zinc-400">waveColors</span>=
                    <span className="text-zinc-400">{"{["}</span>
                    {colors.map((hex, i) => (
                      <label
                        key={i}
                        title={`Click to customize color ${i + 1}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-white/10"
                      >
                        <input
                          type="color"
                          value={hex}
                          onChange={(e) =>
                            updateColor(i as 0 | 1 | 2, e.target.value)
                          }
                          className="sr-only"
                        />
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-[2px] ring-1 ring-white/30"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="underline decoration-dotted decoration-white/30 underline-offset-4 text-zinc-100">
                          &quot;{hex}&quot;
                        </span>
                        {i < 2 && <span className="text-zinc-500">,</span>}
                      </label>
                    ))}
                    <span className="text-zinc-400">{"]}"}</span>
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">8</span>
                  <span className="pl-12">
                    <span className="text-zinc-400">amplitude</span>={"{"}
                    <span className="underline decoration-dotted decoration-white/30 underline-offset-4 text-zinc-100">
                      {amplitude.toFixed(1)}
                    </span>
                    {"}"}
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">9</span>
                  <span className="pl-12">
                    <span className="text-zinc-400">swell</span>={"{"}
                    <span className="underline decoration-dotted decoration-white/30 underline-offset-4 text-zinc-100">
                      {Math.round(swell)}
                    </span>
                    {"}"}
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">10</span>
                  <span className="pl-12">
                    <span className="text-zinc-400">lightAngle</span>={"{"}
                    <span className="underline decoration-dotted decoration-white/30 underline-offset-4 text-zinc-100">
                      {Math.round(lightAngle)}
                    </span>
                    {"}"}
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">11</span>
                  <span className="pl-12">
                    <span className="text-zinc-400">speed</span>={"{"}
                    <span className="underline decoration-dotted decoration-white/30 underline-offset-4 text-zinc-100">
                      {speed.toFixed(2)}
                    </span>
                    {"}"}
                  </span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">12</span>
                  <span className="pl-8 text-white">/&gt;</span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">13</span>
                  <span className="pl-4">);</span>
                </div>
                <div className="flex gap-4">
                  <span className="select-none text-zinc-600 w-4 text-right">14</span>
                  <span>{"}"}</span>
                </div>
              </div>
            </motion.div>

            {/* Right Column: Terminal Card + Presets & Color Customizer Card */}
            <div className="flex flex-col gap-5">
              {/* Top-Right Floating Terminal Window */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.06 }}
                className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#121015]/78 shadow-[0_20px_60px_rgba(0,0,0,0.5)] backdrop-blur-xl"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2">
                  <span className="w-6" />
                  <span className="font-mono text-[11px] text-zinc-400">
                    Terminal
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText(cliSnippet, "cmd")}
                    title="Copy command"
                    className="rounded p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    {copiedCmd ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="space-y-1.5 px-4 py-3.5 font-mono text-[11.5px]">
                  <div className="truncate text-zinc-100">
                    <span className="mr-2 text-zinc-500">$</span>
                    {cliSnippet}
                  </div>
                  <div className="text-zinc-400">
                    <span className="mr-1.5" style={{ color: colors[1] }}>
                      ✓
                    </span>
                    Loaded palette: <span className="text-zinc-200">{activeTheme.name}</span>
                    {isModified ? " (customized)" : ""}
                  </div>
                  <div className="text-zinc-500">
                    <span className="mr-1.5" style={{ color: colors[1] }}>
                      ✓
                    </span>
                    GPU shader compiled at 60fps.
                  </div>
                </div>
              </motion.div>

              {/* Bottom-Right Floating Presets + Live Color Customizer */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.12 }}
                className="overflow-hidden rounded-2xl border border-white/[0.11] bg-[#141013]/82 shadow-[0_24px_70px_rgba(0,0,0,0.6)] backdrop-blur-xl"
              >
                <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
                  <span className="w-12" />
                  <span className="font-mono text-[11px] text-zinc-400">
                    Presets
                  </span>
                  <div className="flex w-12 justify-end">
                    {isModified && (
                      <button
                        type="button"
                        onClick={() => selectTheme(activeId)}
                        title="Reset theme"
                        className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 5 Signature Themes: Aurora, Ocean, Halos, Penitentes, Obsidian */}
                <div className="space-y-1 p-2.5">
                  {WAVE_THEMES.map((theme) => {
                    const isActive = activeId === theme.id;
                    const rowColors = isActive ? colors : theme.colors;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => selectTheme(theme.id)}
                        className={`relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors ${
                          isActive
                            ? "text-white"
                            : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="active-preset-row"
                            transition={{
                              type: "spring",
                              stiffness: 420,
                              damping: 34,
                            }}
                            className="absolute inset-0 rounded-xl border border-white/[0.08] bg-white/[0.09]"
                          />
                        )}

                        <div className="relative z-10 flex items-center gap-3">
                          {/* 3 Overlapping Color Dots */}
                          <span className="flex items-center -space-x-1">
                            {rowColors.map((hex, i) => (
                              <span
                                key={i}
                                className="h-3.5 w-3.5 rounded-full ring-1 ring-black/60"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          <span className="text-[13px] font-medium">
                            {theme.name}
                          </span>
                        </div>

                        <span className="relative z-10 font-mono text-[11px] text-zinc-500">
                          amplitude{" "}
                          {(isActive ? amplitude : theme.amplitude).toFixed(1)}{" "}
                          · swell {Math.round(isActive ? swell : theme.swell)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Color & Wave Customizer Drawer */}
                <div className="border-t border-white/[0.07] px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setShowControls((v) => !v)}
                    className="flex w-full items-center justify-between text-xs text-zinc-300 transition-colors hover:text-white"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
                      Customize {activeTheme.name} colors &amp; waves
                    </span>
                    <ArrowUpRight
                      className={`h-3.5 w-3.5 text-zinc-500 transition-transform ${
                        showControls ? "rotate-90" : ""
                      }`}
                    />
                  </button>

                  {showControls && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="mt-3.5 space-y-3.5 overflow-hidden pt-1"
                    >
                      {/* Custom Color Pickers (BG + 3 Wave Stops) */}
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { label: "Base", val: bg, onChange: setBg },
                          {
                            label: "Deep",
                            val: colors[0],
                            onChange: (v: string) => updateColor(0, v),
                          },
                          {
                            label: "Mid",
                            val: colors[1],
                            onChange: (v: string) => updateColor(1, v),
                          },
                          {
                            label: "Crest",
                            val: colors[2],
                            onChange: (v: string) => updateColor(2, v),
                          },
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
                            <span
                              className="h-5 w-full rounded-md ring-1 ring-white/20"
                              style={{ backgroundColor: slot.val }}
                            />
                            <span className="font-mono text-[9.5px] uppercase text-zinc-400">
                              {slot.label}
                            </span>
                          </label>
                        ))}
                      </div>

                      {/* Tactile Sliders */}
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                        <div className="space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-zinc-400">
                            <span>AMPLITUDE</span>
                            <span className="text-zinc-200">
                              {amplitude.toFixed(1)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1.0}
                            max={4.5}
                            step={0.1}
                            value={amplitude}
                            onChange={(e) => setAmplitude(Number(e.target.value))}
                            className="kx-slider w-full"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-zinc-400">
                            <span>SWELL</span>
                            <span className="text-zinc-200">
                              {Math.round(swell)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={15}
                            max={60}
                            step={1}
                            value={swell}
                            onChange={(e) => setSwell(Number(e.target.value))}
                            className="kx-slider w-full"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-zinc-400">
                            <span>LIGHT ANGLE</span>
                            <span className="text-zinc-200">
                              {Math.round(lightAngle)}°
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            step={1}
                            value={lightAngle}
                            onChange={(e) =>
                              setLightAngle(Number(e.target.value))
                            }
                            className="kx-slider w-full"
                          />
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between font-mono text-[10px] text-zinc-400">
                            <span>SPEED</span>
                            <span className="text-zinc-200">
                              {speed.toFixed(2)}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.05}
                            max={0.8}
                            step={0.01}
                            value={speed}
                            onChange={(e) => setSpeed(Number(e.target.value))}
                            className="kx-slider w-full"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
