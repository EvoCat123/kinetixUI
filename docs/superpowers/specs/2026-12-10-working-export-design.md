# Working code export — design

## Why
The Copy buttons currently hand out code that breaks when pasted: the `npx kinetixui` command 404s on npm, and the
`Hero.tsx` snippet imports a `GradientWaves` file nobody can get, with prop names (`theme`, `waveColors`) that don't
match the real component. The export is the reason someone would use kinetixUI, so it has to work.

## Approaches
1. **Copy the whole component (picked).** One tap copies a single self-contained file with the visitor's colours and
   slider values baked in. Paste and it runs. No package, nothing to maintain.
2. **Publish a real npm CLI.** Makes `npx … add gradient-waves` true, but it's a separate project (installer, npm
   publishing, a new name since `kinetixui` is blocked) for the same end result.

Picked 1: same result for the visitor, a fraction of the work, nothing that can go stale on npm.

## What changes on the page
- **Code card gets two tabs:**
  - `GradientWaves.tsx` — the full component file (scrollable). Copy copies the whole file.
  - `Hero.tsx` — how to use it: `import { GradientWaves } from "./GradientWaves"` and `<GradientWaves … />` with the
    current colours and values as props. Keeps the tap-to-change colour chips. Copy copies this snippet.
- **Terminal card becomes a "How to use" card** with three true steps: copy `GradientWaves.tsx` into your project,
  use it like `Hero.tsx`, give its parent box a height. The fake `npx` line and "GPU shader compiled at 60fps" go.
- **Tuner always open:** the colour pickers and sliders (Base / Deep / Mid / Crest, amplitude, swell, light angle,
  speed) are always shown under the presets, so nobody misses them. The open/close toggle and its arrow go; the row
  becomes a plain "Customize Ocean colors & waves" label. The "Tune Colors" (header) and "Customize colors" (hero)
  buttons now scroll to the tuner and give it a brief glow, so they still do something visible.

- **Nav:** remove "Studio" and "Themes" (both already live on the homepage). Add "Animations" next to the kinetixUI
  name; it opens a new Animations page. The kinetixUI name links back to the homepage.
- **New Animations page** (`/animations/`): a grid of animation cards, one today (Gradient Waves), more added later.
  Each card shows a small live preview of the component, its name, a one-line description and how many presets it
  has. Tapping the card opens that component's studio (for Gradient Waves, the homepage). One column on phones, a
  grid on desktop. Same header as the homepage, with "Animations" shown as the current page.

## Goals
- Pasting both files into a blank React project (Next.js or Vite) shows the same waves as the preview, with the same
  colours and motion.
- The exported file and the live preview never drift apart.

## Non-goals
- No npm package, no CLI.
- No other components yet.

## Anti-goals
- Anything copied that doesn't run as-is.

## Calls I made (correct any)
- **One source of truth:** the shader and the drawing code live in one place, and the site builds the copied file
  from that same source, so a fix to the waves updates the export automatically.
- **The exported file needs only React** — no Tailwind, no framer-motion. It fills its parent box via inline styles and
  starts with `"use client"` so it works in Next.js.
- **Values are baked in as defaults** and can still be overridden by props, so `<GradientWaves />` alone shows the
  visitor's tuned look.
- **Respect "reduce motion"**: if the device asks for less motion, the waves hold still (shown as one frame) in both
  the preview and the export.
- **The animations list lives in one data file**, so adding an animation later means adding one entry, not editing the page.
- **On the Animations page the header's "Tune Colors" button becomes "Open studio"** and goes to the homepage, since
  there's nothing to tune on the list page.
- Check before shipping: paste the copied files into a fresh Vite React app and confirm it renders with no errors.
