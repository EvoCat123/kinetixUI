# kinetixUI

Custom animations for projects people remember. Tune sculpted WebGL gradient waves live in the browser, then copy a
component that works the moment you paste it.

**Live:** https://evocat123.github.io/kinetixUI/

## Features

- **Gradient Waves studio**: a lit, moving WebGL wave backdrop with 5 presets: Aurora, Ocean, Halos, Penitentes and
  Obsidian.
- **Always-open tuner**: four colours (base, deep, mid, crest) plus amplitude, swell, light angle and speed, all live.
- **Working code export**:
  - `GradientWaves.tsx` is the whole component, with your tuned values baked in. It needs only React.
  - `Hero.tsx` shows how to place it on a page.
  - Copy works even where the browser blocks the clipboard API.
- **Section pages**: Animations, Slides & Video, Wallpapers and Palettes, linked from the header. They show
  "Coming soon" for now; Gradient Waves lives on the homepage.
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

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # export + clipboard tests
npm run typecheck
npm run build      # static site in out/
```

Editing `GradientWaves.tsx` while `npm run dev` is running? Run `npm run gen` to refresh the copyable version.
