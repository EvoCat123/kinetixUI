/** One component on the Components page. Its code lives in src/components/kit/<componentName>.tsx. */
export interface KitDemo {
  id: string;
  name: string;
  /** The React component's name, and its file name in src/components/kit/. */
  componentName: string;
  description: string;
  /** What to do with it. Only the search reads it. */
  hint: string;
  /** It plays sound once someone presses play. */
  sound?: boolean;
  /**
   * It draws with WebGL. Browsers allow only about 16 WebGL canvases on a page, and the gallery's animations use
   * most of them, so these run only while on screen.
   */
  webgl?: boolean;
}

/** A kind of component: a section of the Components gallery, with an anchor of its id (/components/#polaroid-develop). */
export type KitSectionId =
  | "polaroid-develop"
  | "shutter-card"
  | "tape-deck"
  | "heat-touch"
  | "magnet-board";

export interface KitSection {
  id: KitSectionId;
  title: string;
  /** The kind in plain words, under each card's name and above a component's title ("Instant photo"). */
  kind: string;
  blurb: string;
  demos: [KitDemo, KitDemo];
}

export const KIT_SECTIONS: KitSection[] = [
  {
    id: "polaroid-develop",
    title: "PolaroidDevelop",
    kind: "Instant photo",
    blurb: "A photo that develops in front of you.",
    demos: [
      {
        id: "instant-classic",
        name: "Instant Classic",
        componentName: "InstantClassic",
        description:
          "An instant photo slides out of the camera blank and develops over about eight seconds, from murky teal to warm full colour. Shaking it hurries it along.",
        hint: "Click the camera, then drag the photo back and forth to shake it.",
        webgl: true,
      },
      {
        id: "darkroom-tray",
        name: "Darkroom Tray",
        componentName: "DarkroomTray",
        description:
          "A black-and-white print in a developer tray under a red safelight. The picture rises out of white paper while the liquid rocks.",
        hint: "Click the tray to rock it.",
        webgl: true,
      },
    ],
  },
  {
    id: "shutter-card",
    title: "ShutterCard",
    kind: "Shutter",
    blurb: "A card hidden behind a shutter that opens to reveal it.",
    demos: [
      {
        id: "aperture-iris",
        name: "Aperture Iris",
        componentName: "ApertureIris",
        description:
          "Eight metal blades close over a card and spiral open to reveal it, like a camera lens. Clicking takes a shot: a flash, the blades snap shut, and the next photo opens.",
        hint: "Hover to open, click to take a shot.",
      },
      {
        id: "louvre-blinds",
        name: "Louvre Blinds",
        componentName: "LouvreBlinds",
        description:
          "Window slats that tilt open from top to bottom in a wave, laying stripes of sunlight across the card behind them.",
        hint: "Hover to open; move up and down to tilt them.",
      },
    ],
  },
  {
    id: "tape-deck",
    title: "TapeDeck",
    kind: "Tape deck",
    blurb: "A music player you can feel the mechanics of. Both play a short built-in tune.",
    demos: [
      {
        id: "cassette-deck",
        name: "Cassette Deck",
        componentName: "CassetteDeck",
        description:
          "A cassette in a clear deck. The reels turn and the tape moves from one spool to the other as the song plays; the keys press down; the meters bounce to the real sound.",
        hint: "Press play (has sound), then fast-forward or rewind.",
        sound: true,
      },
      {
        id: "reel-to-reel",
        name: "Reel to Reel",
        componentName: "ReelToReel",
        description: "An open-reel recorder: two big reels, tape running over the heads, needle meters swinging with the music.",
        hint: "Click play (has sound); drag a reel to scrub.",
        sound: true,
      },
    ],
  },
  {
    id: "heat-touch",
    title: "HeatTouch",
    kind: "Heat touch",
    blurb: "The pointer leaves warmth behind that spreads and fades.",
    demos: [
      {
        id: "thermal-camera",
        name: "Thermal Camera",
        componentName: "ThermalCamera",
        description:
          "Heat from the pointer spreads and cools, seen through a thermal camera in ironbow colours, with a live temperature reading at the crosshair.",
        hint: "Move around, or hold the button down to heat one spot.",
        webgl: true,
      },
      {
        id: "liquid-crystal",
        name: "Liquid Crystal",
        componentName: "LiquidCrystal",
        description:
          "A glossy black heat-sensitive surface, like a mood ring: touching it leaves rainbow prints that slowly fade back to black.",
        hint: "Press and hold, then drag.",
        webgl: true,
      },
    ],
  },
  {
    id: "magnet-board",
    title: "MagnetBoard",
    kind: "Magnet board",
    blurb: "Things you can grab and move, held by magnets.",
    demos: [
      {
        id: "fridge-poetry",
        name: "Fridge Poetry",
        componentName: "FridgePoetry",
        description:
          "Word magnets on a fridge door. Drag them into a line; they tilt as you carry them and nudge the others out of the way.",
        hint: "Drag the words around.",
      },
      {
        id: "iron-filings",
        name: "Iron Filings",
        componentName: "IronFilings",
        description:
          "Thousands of iron filings line up along the field of two bar magnets. Move a magnet and the pattern follows it.",
        hint: "Drag a magnet; double-click one to flip it.",
      },
    ],
  },
];

export const KIT_DEMOS: KitDemo[] = KIT_SECTIONS.flatMap((s) => s.demos);

export function kitSection(id: KitSectionId): KitSection {
  const section = KIT_SECTIONS.find((s) => s.id === id);
  if (!section) throw new Error(`No kit section "${id}"`);
  return section;
}

/** The section a component is in. */
export function kitSectionOf(demo: KitDemo): KitSection {
  const section = KIT_SECTIONS.find((s) => s.demos.some((d) => d.id === demo.id));
  if (!section) throw new Error(`No kit section holds "${demo.id}"`);
  return section;
}

export function kitDemo(id: string): KitDemo {
  const demo = KIT_DEMOS.find((d) => d.id === id);
  if (!demo) throw new Error(`No kit component "${id}"`);
  return demo;
}

/** What the gallery's search reads for each component: its kind stands in for a category, the kind's blurb for a tagline. */
export interface KitSearchItem {
  id: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  componentName: string;
}

export const KIT_SEARCH_ITEMS: KitSearchItem[] = KIT_SECTIONS.flatMap((s) =>
  s.demos.map((d) => ({
    id: d.id,
    name: d.name,
    category: s.title,
    tagline: s.blurb,
    description: `${d.description} ${d.hint}`,
    componentName: d.componentName,
  }))
);
