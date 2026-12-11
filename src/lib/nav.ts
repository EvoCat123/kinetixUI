/** The header's section links, in the order they appear. Add an entry here to add a link. */
export const NAV_ITEMS = [
  { id: "animations", label: "Animations", href: "/animations/" },
  { id: "scratch-card", label: "ScratchCard", href: "/scratch-card/" },
  { id: "x-ray-lens", label: "XRayLens", href: "/x-ray-lens/" },
  { id: "polaroid-develop", label: "PolaroidDevelop", href: "/polaroid-develop/" },
  { id: "bubble-chat", label: "BubbleChat", href: "/bubble-chat/" },
  { id: "shutter-card", label: "ShutterCard", href: "/shutter-card/" },
  { id: "tape-deck", label: "TapeDeck", href: "/tape-deck/" },
  { id: "heat-touch", label: "HeatTouch", href: "/heat-touch/" },
  { id: "magnet-board", label: "MagnetBoard", href: "/magnet-board/" },
  { id: "wallpapers", label: "Wallpapers", href: "/wallpapers/" },
] as const;

export type NavId = (typeof NAV_ITEMS)[number]["id"];
