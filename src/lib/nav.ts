/** The header's section links, in the order they appear. Add an entry here to add a link. */
export const NAV_ITEMS = [
  { id: "animations", label: "Animations", href: "/animations/" },
  { id: "slides-video", label: "Slides & Video", href: "/slides-video/" },
  { id: "wallpapers", label: "Wallpapers", href: "/wallpapers/" },
  { id: "palettes", label: "Palettes", href: "/palettes/" },
] as const;

export type NavId = (typeof NAV_ITEMS)[number]["id"];
