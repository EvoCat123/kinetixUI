# Component pages: two live components on each header page

**Status:** approved 2026-12-11 (the user reviewed a live design sheet of all 18 and said "Yes, build all 18").

## Intent

The header's nine pages after Animations (ScratchCard, XRayLens, PolaroidDevelop, BubbleChat, ShutterCard, TapeDeck,
HeatTouch, MagnetBoard, Wallpapers) were blank or "Coming soon". Each now shows two interactive components that can
be copied into a React project, the way the Animations page hands out shaders.

## What was approved

A design sheet with 18 working prototypes, two per page, each with a description and a "Try" line. Those texts are in
`src/lib/kit.ts` unchanged. Fixes made during review are part of the approved design:

- Darkroom Tray develops only while it is mostly on screen.
- Louvre Blinds always look open while hovered.
- Liquid Crystal shows banded rings rather than one soft gradient.

## How it is built

- **One file per component:** `src/components/kit/<Name>.tsx`. Its only imports are React and one line from
  `src/lib/kitRuntime.ts`.
- **The runtime:** a device-resolution canvas, a pointer, a full-screen shader quad, frames only while on screen, and
  everything released on unmount.
- **The copy buttons:** "Copy component" replaces that import line with the runtime between its `kinetix:kit`
  markers (`src/lib/kitExport.ts`), so the copied file needs only React. "Copy for AI" wraps the same file in setup
  steps.
- **Loading the copy text:** the text comes from `src/generated/kit/` (written by `npm run gen`). It is loaded only
  when a card is about to be copied, so pages stay small.
- **Reset:** the button remounts the component with a new React key.
- **Fonts:** a component that uses a web font loads it itself, so it works outside this site.
- **Tests:** every copied component is type-checked strictly as if pasted into a fresh React project. The generated
  copies must match the files on disk.

## Approaches considered

- **Chosen: port each sheet demo to a self-contained React component.** It keeps the site's rule that the preview
  and the copied code are the same file.
- **Rejected: embed the sheet's vanilla JS as-is.** The copy buttons would hand out non-React code.
- **Rejected: rewrite as idiomatic React state.** The demos are imperative canvas and WebGL. Rewriting them would
  risk changing what was approved, for no visible gain.

## Not in scope

Colour or prop tuning panels like the Animations editor have, share links, and downloadable wallpaper images.
