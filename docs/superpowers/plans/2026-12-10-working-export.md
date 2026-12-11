# Working Export, Animations Page & Always-Open Tuner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the copied code really work, open the tuner by default, and replace Studio/Themes in the nav with an
Animations page.

**Architecture:** The live preview and the exported file are the *same* source file,
`src/components/GradientWaves.tsx` (React only, inline styles, shader inline). The site imports that file's raw text
(webpack `?raw` → `asset/source`) and swaps the marked defaults block for the visitor's values to build the copied
file. The homepage keeps its single-page studio; a new static route `/animations/` lists animations from a data file.

**Tech Stack:** Next.js 15 static export, React 19, TypeScript, Tailwind 3, framer-motion, lucide-react; Vitest (new,
dev only) for the export generator.

**Spec:** `docs/superpowers/specs/2026-12-10-working-export-design.md`

## Global Constraints

- The copied `GradientWaves.tsx` needs only React: no Tailwind classes, no framer-motion, no `@/` imports.
- Copied code runs as-is when pasted into a blank Next.js or Vite React project.
- Live preview and export never drift: one source file, no duplicated shader strings.
- No dead buttons. Every button does something visible.
- No console errors. `npm run typecheck`, `npm test` and `npm run build` pass before each commit.
- Works at 390px wide and on desktop; no horizontal page scroll.
- Respect `prefers-reduced-motion`.
- Each task ends with a commit and `git push` to `main` (the user wants GitHub kept current).

## Review Focus

1. **No WebGL** (old phone, blocked GPU): the component shows its `bg` colour instead of a black/empty box, no crash. → Task 1 test.
2. **Clipboard blocked** (in-app browsers, non-HTTPS): Copy still copies via a hidden-textarea fallback, and shows the checkmark only on success. → Task 2.
3. **Hex written by hand in the props** (`"#FFF"`, `"#38BDF8"`): parses the same as `"#ffffff"` / `"#38bdf8"`. → Task 1 test.
4. **Parent box with no height**: the usage snippet always wraps the waves in a box with a height, and the How-to card says so. → Task 2.
5. **Reduced motion on**: waves hold still but still redraw when colours change. → Task 1 (manual check in Task 4).

---

### Task 1: One exportable `GradientWaves` component + export generator

**Files:**
- Create: `src/components/GradientWaves.tsx` (moved and reworked from `src/components/GradientWavesCanvas.tsx`, which is deleted)
- Create: `src/lib/exportCode.ts`, `src/types/raw.d.ts`, `src/lib/exportCode.test.ts`, `vitest.config.ts`
- Modify: `next.config.ts` (webpack rule), `package.json` (vitest + `"test": "vitest run"`), `src/app/page.tsx` (import swap only)

**Interfaces:**
- Produces:
  - `src/components/GradientWaves.tsx`: starts with `"use client";`. `export interface GradientWavesProps { bg?: string; colors?: [string, string, string]; amplitude?: number; swell?: number; lightAngle?: number; speed?: number; className?: string; style?: React.CSSProperties }`. `export function GradientWaves(props)` and `export default GradientWaves`. Exports `hexToRgb(hex: string): [number, number, number]` (handles 3- and 6-digit, any case, with or without `#`).
  - Defaults block, exactly delimited (generator depends on these marker lines):
    ```ts
    // kinetix:defaults:start
    const DEFAULTS = { bg: "#120905", colors: ["#9a3412", "#fb923c", "#fef3c7"] as [string, string, string], amplitude: 3.2, swell: 40, lightAngle: 60, speed: 0.2 };
    // kinetix:defaults:end
    ```
  - `src/lib/exportCode.ts`: `export interface WaveConfig { bg: string; colors: [string, string, string]; amplitude: number; swell: number; lightAngle: number; speed: number }`; `export function buildComponentSource(cfg: WaveConfig): string`; `export function buildUsageSnippet(cfg: WaveConfig): string`. Number formatting: amplitude `toFixed(1)`, swell and lightAngle `Math.round`, speed `toFixed(2)`.

- [ ] **Step 1: Set up Vitest and raw imports.** `npm i -D vitest`. `vitest.config.ts` with the `@` → `src` alias. `next.config.ts` adds `webpack(config) { config.module.rules.push({ resourceQuery: /raw/, type: "asset/source" }); return config; }`. `src/types/raw.d.ts`: `declare module "*?raw" { const src: string; export default src; }`.

- [ ] **Step 2: Write the failing tests** in `src/lib/exportCode.test.ts`:
  - `buildComponentSource` with Ocean values (`bg "#040917"`, colors `["#1d4ed8","#38bdf8","#e0f2fe"]`, 1.9, 26, 64, 0.18) contains `bg: "#040917"`, `"#38bdf8"`, `amplitude: 1.9`, `swell: 26`, `lightAngle: 64`, `speed: 0.18`, and no longer contains `"#120905"`.
  - Output starts with `"use client";`, contains `export function GradientWaves`, and does not contain `@/`, `framer-motion`, `className="` with Tailwind utility names (`absolute`, `inset-0`).
  - Output has no TypeScript syntax errors: `ts.transpileModule(src, { reportDiagnostics: true, compilerOptions: { jsx: ts.JsxEmit.ReactJSX } }).diagnostics` is empty.
  - `buildUsageSnippet(ocean)` contains `import { GradientWaves } from "./GradientWaves";`, `bg="#040917"`, `colors={["#1d4ed8", "#38bdf8", "#e0f2fe"]}`, `speed={0.18}`, and a wrapper with `height:`; it also transpiles with no diagnostics.
  - `hexToRgb("#FFF")` equals `hexToRgb("#ffffff")` equals `[1, 1, 1]`; `hexToRgb("38BDF8")` equals `hexToRgb("#38bdf8")`.

- [ ] **Step 3: Run `npm test`.** Expected: FAIL (module `@/lib/exportCode` not found).

- [ ] **Step 4: Build `GradientWaves.tsx`.** Move the shader strings, helpers and render loop from `GradientWavesCanvas.tsx` into it unchanged in behaviour, plus:
  - Props fall back to `DEFAULTS`.
  - The canvas gets inline style `{ display: "block", width: "100%", height: "100%", backgroundColor: bg, ...style }` so it fills its parent and shows `bg` when WebGL is missing.
  - Reduced motion: read `matchMedia("(prefers-reduced-motion: reduce)")` (and listen for changes); while it matches, `simTime` does not advance but frames still draw.
  - Delete `GradientWavesCanvas.tsx`; in `page.tsx` swap to `<GradientWaves … className="absolute inset-0" />`.

- [ ] **Step 5: Build `exportCode.ts`.** `import componentRaw from "@/components/GradientWaves.tsx?raw"`; `buildComponentSource` replaces the text between the two marker lines (markers kept) with a `DEFAULTS` line from `cfg`; throws if markers are missing. `buildUsageSnippet` returns a `Hero` component rendering `<section style={{ position: "relative", height: "100vh" }}>` around `<GradientWaves … />` with all six props.

- [ ] **Step 6: Run `npm test`, `npm run typecheck`, `npm run build`.** Expected: all pass; the homepage looks the same as before in the browser.

- [ ] **Step 7: Commit and push.** `git commit -m "Make GradientWaves a standalone exportable component with export generator"` then `git push`.

---

### Task 2: Studio changes — code tabs, How-to card, always-open tuner

**Files:**
- Create: `src/lib/copyText.ts`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Consumes: `buildComponentSource`, `buildUsageSnippet`, `WaveConfig` (Task 1).
- Produces: `export async function copyText(text: string): Promise<boolean>` in `src/lib/copyText.ts` — tries `navigator.clipboard.writeText`, falls back to a hidden `<textarea>` + `document.execCommand("copy")`, returns whether it worked. Task 3 does not use it.

- [ ] **Step 1: Code card tabs.** Header shows two tabs, `GradientWaves.tsx` and `Hero.tsx` (default `Hero.tsx`), with one Copy button that copies the active tab's text and shows the green checkmark for 1.8s only when `copyText` returns true. `GradientWaves.tsx` tab: `<pre>` of `buildComponentSource(cfg)`, `max-h-[420px] overflow-auto`, mono 12px. `Hero.tsx` tab: the existing line-numbered view rewritten to match `buildUsageSnippet(cfg)` line for line, keeping the tap-to-change colour chips (now also `bg`).

- [ ] **Step 2: How-to card** replaces the Terminal card. Title "How to use". Three numbered steps: (1) "Copy `GradientWaves.tsx` into your project" with a small Copy button that copies the full component; (2) "Use it like `Hero.tsx`"; (3) "Give the box around it a height — it fills its parent." Footer line: "Needs only React · works in Next.js and Vite". Remove the `npx` line, `cliSnippet`, and "GPU shader compiled at 60fps".

- [ ] **Step 3: Tuner always open.** Delete `showControls` state. The drawer row becomes a non-button label "Customize {theme} colors & waves" (no arrow); pickers and sliders always render. Add `tunerRef` on the presets card and `glow` state: `focusTuner()` scrolls it into view (`block: "center"`, `behavior: "smooth"` unless reduced motion) and sets a 1.2s ring (`ring-2` in `colors[1]`). Header "Tune Colors" and hero "Customize colors" call `focusTuner()`.

- [ ] **Step 4: Verify in the browser** at 375px and desktop: both tabs copy (paste into a text field to check), checkmark shows, tuner visible on load, both buttons scroll and glow, no horizontal scroll, no console errors. `npm run typecheck && npm test && npm run build` pass.

- [ ] **Step 5: Commit and push.** `git commit -m "Add code tabs, How to use card and always-open tuner"` then `git push`.

---

### Task 3: Header with Animations link + Animations page

**Files:**
- Create: `src/components/SiteHeader.tsx`, `src/lib/animations.ts`, `src/app/animations/page.tsx`
- Modify: `src/app/page.tsx` (use `SiteHeader`)

**Interfaces:**
- Produces:
  - `src/lib/animations.ts`: `export interface AnimationEntry { id: string; name: string; description: string; href: string; presetCount: number; preview: WaveConfig }`; `export const ANIMATIONS: AnimationEntry[]` with one entry: `{ id: "gradient-waves", name: "Gradient Waves", description: "Sculpted WebGL waves with live colour and light controls.", href: "/", presetCount: WAVE_THEMES.length, preview: <Ocean values> }`.
  - `SiteHeader({ current: "home" | "animations"; accent: string; onTune?: () => void })`. Left: `kinetixUI` logo as `next/link` to `/`, then `/`, then `Animations` link to `/animations/` (white when `current === "animations"`, zinc-400 otherwise). Visible on phones too (not `hidden sm:flex`). Right: GitHub link, then either a "Tune Colors" button calling `onTune` (home) or an "Open studio" link to `/` (animations). All tap targets ≥ 44px tall.

- [ ] **Step 1: Build `SiteHeader`** and use it on the homepage (removing the Studio button and Themes label). Check at 375px that logo, Animations, GitHub and the right button fit on one row with no overflow; if not, the GitHub link shows icon-only under `sm`.

- [ ] **Step 2: Build `src/app/animations/page.tsx`.** Heading "Animations", one-line intro, a grid of cards from `ANIMATIONS` (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`). Each card is a `next/link` to `entry.href`: a 16:10 live `<GradientWaves {...entry.preview} />` preview on top, then name, description and "{presetCount} presets" with an arrow. Press feedback `active:scale-[0.98]`.

- [ ] **Step 3: Verify.** `npm run build` lists `/animations`. In the browser (dev server and `out/` via preview): Animations link opens the page, card opens the studio, logo goes home, Open studio goes home; works at 375px and desktop; no console errors. `GITHUB_PAGES=true npm run build` produces `out/animations/index.html` with `/kinetixUI/` asset paths.

- [ ] **Step 4: Commit and push.** `git commit -m "Replace Studio/Themes nav with Animations page"` then `git push`.

---

### Task 4: Prove the export works, update README, ship

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Paste test.** In the scratchpad, `npm create vite@latest paste-test -- --template react-ts`, `npm install`. Generate the two files with Ocean values (via a small Vitest-run script or by copying from the site), save as `src/GradientWaves.tsx` and `src/Hero.tsx`, render `<Hero />` from `App.tsx`. `npm run build` passes and the dev page shows blue waves with no console errors.

- [ ] **Step 2: Reduced-motion check.** In the browser, emulate reduced motion: waves hold still; changing a colour still updates the preview.

- [ ] **Step 3: README.** What it is, live link `https://evocat123.github.io/kinetixUI/`, features (5 presets, live tuner, copy a working component, Animations page), how to use the copied code, run/test/build commands.

- [ ] **Step 4: Commit, push, confirm deploy.** `git commit -m "Update README for working export and Animations page"`, `git push`, `gh run watch` the deploy, then load the live site and `/kinetixUI/animations/` on a phone-size viewport.
