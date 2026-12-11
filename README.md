# kinetixUI

Custom animations for projects people remember. Tune sculpted WebGL gradient waves live in the browser, then copy a
component that works the moment you paste it.

**Live:** https://evocat123.github.io/kinetixUI/

## Features

- **Gradient Waves studio**: a lit, moving WebGL wave backdrop with 6 presets: Aurora, Ocean, Halos, Penitentes,
  Obsidian and Sakura.
- **Always-open tuner**: four colours (base, deep, mid, crest) plus amplitude, swell, light angle and speed, all live.
- **Working code export**:
  - `GradientWaves.tsx` is the whole component, with your tuned values baked in. It needs only React.
  - `Hero.tsx` shows how to place it on a page.
  - Copy works even where the browser blocks the clipboard API.
- **Components** (`/components/`, the only link in the header): one gallery of the 12 animations and the 18
  interactive components, with one search box and one row of filters (All, Animations, then each kind of component)
  for all 30. On wide screens the left sidebar lists all of them. The old `/animations/` address opens the same
  gallery.
- **Animations**: 12 cards, three across, each with its own maths:
  - Backgrounds: **Liquid Chrome**, **Neon Topography**, **Hyperspeed Warp**
  - Nature: **Cherry Blossom** (petals on the wind, cursor stirs a gust), **Mountain Mist** (parallax ridges and
    fog), **Northern Lights** (aurora over a lake), **Firefly Forest** (fireflies drift toward the cursor)
  - Space: **Event Horizon** (a black hole whose gravity bends each light ray)
  - Weather: **Rain on Glass** (drops that act as lenses; the cursor wipes the glass)
  - Retro: **Sunset Grid**; Patterns: **Halftone Pulse**; Fractals: **Julia Bloom**

  Each card holds still until the pointer is on it (phones and tablets, which can't hover, always play), and a still
  card does no drawing at all. Opening a card goes to that animation's editor
  (`/animations/<id>/`), where it always plays: on wide screens a left sidebar to search and switch animations
  (press `/` to search), and the stage with previous/next arrows. Under the stage: every colour the animation draws with (Base, Shadow, Body…);
  clicking one opens a picker for it (saturation/brightness square, hue bar, eyedropper where the browser has one,
  Hex/RGB/HSL field with copy), and clicking it again or pressing Escape closes it. Below that, the six presets and
  the motion controls, mouse strength, grain, auto cursor and pause, side by side. Every change eases in; every
  shader follows the pointer and adds anti-banding grain.
  - **Lit edges**: the sidebars and cards sit on a purple-tinted near-black (`#120f16`). Hovering near an edge puts a
    stripe of light on it that follows the mouse and stops where it stops, in the colour last chosen on the homepage.
  - **Copy component**: the whole `LiquidChrome.tsx` (etc.), your values baked in, React only.
  - **Copy for AI**: a ready prompt for an AI coding assistant, with setup steps, props and the component.
  - **Copy link**: a URL that reopens your exact look.
  - **Heart**: saved in this browser.
  - Works on phones: stage that stays in view while you tune, touch-friendly sliders and colour picker.
- **Interactive components**: 18 live React components below the animations, two of each kind, in sections you can
  link to (`/components/#scratch-card`). The WebGL ones run only while on screen, so the page stays under the
  browser's limit on WebGL canvases. Each card has
  **Copy component** (the whole `.tsx` file, React only), **Copy for AI**, and **Reset** where there's something
  to start over.
  - ScratchCard: **Gold Foil Ticket** (scratch gold foil off a prize ticket; confetti when it's cleared), **Holo
    Coupon** (holographic sticker over a discount code you can click to copy)
  - XRayLens: **Luggage Scan** (a suitcase on an airport belt, packed contents in scanner colours under the lens),
    **Watch Movement** (a watch whose lens shows the blueprint of its gears, turning in time)
  - PolaroidDevelop: **Instant Classic** (click the camera; the photo develops, faster if you shake it),
    **Darkroom Tray** (a print rising out of white paper under a red safelight; click to rock the tray)
  - BubbleChat: **Gooey Messenger** (typing dots melt into each message; type your own), **Comic Balloons**
    (balloons pop onto a halftone panel, lettered in as they're said)
  - ShutterCard: **Aperture Iris** (eight blades spiral open; click to take a shot), **Louvre Blinds** (slats
    tilt open in a wave and lay stripes of sunlight over the card)
  - TapeDeck: **Cassette Deck** and **Reel to Reel**, both playing a short built-in tune with real meters
  - HeatTouch: **Thermal Camera** (ironbow heat with a live readout), **Liquid Crystal** (rainbow mood-ring
    prints on a glossy black sheet)
  - MagnetBoard: **Fridge Poetry** (word magnets to drag), **Iron Filings** (filings following two bar magnets)
  - Wallpapers: **Dune Night** (a live phone lock screen, the clock behind the dune crest), **Tide Clock** (a
    desktop sea that follows the time of day)
- **Respects "reduce motion"**: the waves hold still, and colour changes still show.

## Using the copied code

1. Copy `GradientWaves.tsx` into your React project (Next.js, Vite, or any React 18+ app).
2. Render it like `Hero.tsx` does:
   ```tsx
   import { GradientWaves } from "./GradientWaves";

   export default function Hero() {
     return (
       <section style={{ position: "relative", height: "100vh" }}>
         <GradientWaves />
       </section>
     );
   }
   ```
3. Give the box around it a height. The waves fill their parent.

Every prop is optional and defaults to the values you tuned: `bg`, `colors`, `amplitude`, `swell`, `lightAngle`,
`speed`, `className`, `style`.

## How it's built

Next.js 15 (static export) + React 19 + TypeScript + Tailwind CSS, deployed to GitHub Pages by
`.github/workflows/deploy.yml` on every push to `main`.

The live preview and the copied file come from the same source, `src/components/GradientWaves.tsx`.
`npm run gen` (run automatically before `dev` and `build`) writes its text into
`src/generated/gradientWavesSource.ts`. `src/lib/exportCode.ts` then swaps in your values between the
`kinetix:defaults` markers. A test fails if the generated copy ever goes stale.

The animations work the same way. `src/lib/shaderRuntime.ts` holds the drawing code every shader shares
(WebGL1/2 setup, easing, pointer trail, auto cursor, off-screen pause, resolution that drops when frames run slow, no
redraw while nothing on the canvas changes, and the GPU context handed back as soon as the canvas goes away).
The part between its `kinetix:runtime` markers is pasted into each copied component by `src/lib/shaderExport.ts`,
and a test type-checks every copied component as if it were pasted into a fresh React project.

The interactive components work the same way. Each one is one file in `src/components/kit/`, and every one shares
`src/lib/kitRuntime.ts` (a canvas at device resolution, pointer tracking, frames only while on screen, and everything
released on unmount). `src/lib/kitExport.ts` pastes the part between its `kinetix:kit` markers into the copied file
in place of the runtime import, so a copied component needs only React; a test type-checks all of them that way.
The list of sections and their cards is `src/lib/kit.ts`.

### Adding an animation

1. Write the fragment shader in `src/shaders/<name>.ts`, wrapped in `withPrelude(...)`. It gets `u_time`, `u_res`,
   `u_mouse`, `u_trail`, the background `u_bg`, up to four colours `u_c1`…`u_c4` and its three controls in `u_p`;
   finish with `gl_FragColor = vec4(kxFinish(col), 1.0);`. Draw every colour from those uniforms (no hard-coded
   white), so all of it can be changed on the site.
2. Add an entry to `src/lib/animations.ts` (name, component name, category, a label per colour, four controls; a
   fourth colour needs `extraColors`) and append it to `ANIMATIONS`. The gallery, its page, the stage arrows, share
   links and copied code all pick it up.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # export, share link and clipboard tests
npm run typecheck
npm run build      # static site in out/
```

Editing `GradientWaves.tsx` while `npm run dev` is running? Run `npm run gen` to refresh the copyable version.
