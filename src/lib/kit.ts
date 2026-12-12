/** One component on the Components page. Its code lives in src/components/kit/<componentName>.tsx. */
export interface KitDemo {
  id: string;
  name: string;
  /** The React component's name, and its file name in src/components/kit/. */
  componentName: string;
  description: string;
  /** What to do with it. Only the search reads it. */
  hint: string;
  /** Shows a Reset button that starts the component over. */
  resettable: boolean;
  /** It plays sound once someone presses play. */
  sound?: boolean;
  /**
   * It draws with WebGL. Browsers allow only about 16 WebGL canvases on a page, and the gallery's animations use
   * most of them, so these run only while on screen.
   */
  webgl?: boolean;
}

/** A kind of component: a section of the Components gallery, with an anchor of its id (/components/#scratch-card). */
export type KitSectionId =
  | "scratch-card"
  | "x-ray-lens"
  | "polaroid-develop"
  | "bubble-chat"
  | "shutter-card"
  | "tape-deck"
  | "heat-touch"
  | "magnet-board"
  | "wallpapers";

export interface KitSection {
  id: KitSectionId;
  title: string;
  /** The kind in plain words, under each card's name and above a component's title ("Scratch card"). */
  kind: string;
  blurb: string;
  demos: [KitDemo, KitDemo];
}

export const KIT_SECTIONS: KitSection[] = [
  {
    id: "scratch-card",
    title: "ScratchCard",
    kind: "Scratch card",
    blurb: "Drag to scratch off a coating and reveal what's underneath.",
    demos: [
      {
        id: "gold-foil-ticket",
        name: "Gold Foil Ticket",
        componentName: "GoldFoilTicket",
        description:
          "A prize ticket under metallic gold foil that catches the light as you move. Scratching flakes the foil off in gold dust; uncover enough and the rest falls away with confetti.",
        hint: "Drag across the foil.",
        resettable: true,
      },
      {
        id: "holo-coupon",
        name: "Holo Coupon",
        componentName: "HoloCoupon",
        description:
          "A coupon behind a holographic sticker whose rainbow shifts as the pointer moves. Scratch it to reveal a discount code, then click the code to copy it.",
        hint: "Drag to scratch, then click the code.",
        resettable: true,
        webgl: true,
      },
    ],
  },
  {
    id: "x-ray-lens",
    title: "XRayLens",
    kind: "X-ray lens",
    blurb: "A lens that follows the pointer and shows the hidden layer underneath.",
    demos: [
      {
        id: "luggage-scan",
        name: "Luggage Scan",
        componentName: "LuggageScan",
        description:
          "A suitcase rolling along an airport belt. The lens shows what's packed inside in scanner colours: orange for organic, green for mixed, blue for metal.",
        hint: "Move the pointer over the suitcase.",
        resettable: false,
      },
      {
        id: "watch-movement",
        name: "Watch Movement",
        componentName: "WatchMovement",
        description:
          "A clean watch face. Under the lens is the blueprint of the movement, every gear turning in time with the second hand.",
        hint: "Move over the watch; click to make the lens bigger.",
        resettable: false,
      },
    ],
  },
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
        resettable: true,
        webgl: true,
      },
      {
        id: "darkroom-tray",
        name: "Darkroom Tray",
        componentName: "DarkroomTray",
        description:
          "A black-and-white print in a developer tray under a red safelight. The picture rises out of white paper while the liquid rocks.",
        hint: "Click the tray to rock it.",
        resettable: true,
        webgl: true,
      },
    ],
  },
  {
    id: "bubble-chat",
    title: "BubbleChat",
    kind: "Chat",
    blurb: "Chat bubbles with character.",
    demos: [
      {
        id: "gooey-messenger",
        name: "Gooey Messenger",
        componentName: "GooeyMessenger",
        description:
          "A chat where the typing dots melt together into each new message, and bubbles squash a little as they land.",
        hint: "Type a message and press Enter.",
        resettable: true,
      },
      {
        id: "comic-balloons",
        name: "Comic Balloons",
        componentName: "ComicBalloons",
        description:
          "Speech balloons pop onto a halftone comic panel, the words lettered in as they're said. Shouts get a jagged balloon and a shake.",
        hint: "Click the panel for the next line.",
        resettable: true,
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
        resettable: false,
      },
      {
        id: "louvre-blinds",
        name: "Louvre Blinds",
        componentName: "LouvreBlinds",
        description:
          "Window slats that tilt open from top to bottom in a wave, laying stripes of sunlight across the card behind them.",
        hint: "Hover to open; move up and down to tilt them.",
        resettable: false,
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
        resettable: false,
        sound: true,
      },
      {
        id: "reel-to-reel",
        name: "Reel to Reel",
        componentName: "ReelToReel",
        description: "An open-reel recorder: two big reels, tape running over the heads, needle meters swinging with the music.",
        hint: "Click play (has sound); drag a reel to scrub.",
        resettable: false,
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
        resettable: true,
        webgl: true,
      },
      {
        id: "liquid-crystal",
        name: "Liquid Crystal",
        componentName: "LiquidCrystal",
        description:
          "A glossy black heat-sensitive surface, like a mood ring: touching it leaves rainbow prints that slowly fade back to black.",
        hint: "Press and hold, then drag.",
        resettable: true,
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
        resettable: true,
      },
      {
        id: "iron-filings",
        name: "Iron Filings",
        componentName: "IronFilings",
        description:
          "Thousands of iron filings line up along the field of two bar magnets. Move a magnet and the pattern follows it.",
        hint: "Drag a magnet; double-click one to flip it.",
        resettable: true,
      },
    ],
  },
  {
    id: "wallpapers",
    title: "Wallpapers",
    kind: "Wallpaper",
    blurb: "Live wallpapers for phone and desktop.",
    demos: [
      {
        id: "dune-night",
        name: "Dune Night",
        componentName: "DuneNight",
        description:
          "A live lock screen: moonlit dunes under slowly turning stars, with the clock tucked behind the crest of the dune.",
        hint: "Drag sideways to move the moon.",
        resettable: false,
        webgl: true,
      },
      {
        id: "tide-clock",
        name: "Tide Clock",
        componentName: "TideClock",
        description: "A desktop wallpaper that follows the time of day over the sea: dawn, noon, sunset, then stars.",
        hint: "Drag the time slider, or leave it on your own clock.",
        resettable: false,
        webgl: true,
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
