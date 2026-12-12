/** The header's section links, in the order they appear. Add an entry here to add a link. */
export const NAV_ITEMS = [
  { id: "components", label: "Components", href: "/components/" },
  { id: "lab", label: "Lab", href: "/lab/" },
  { id: "docs", label: "Docs", href: "/docs/" },
] as const;

export type NavId = (typeof NAV_ITEMS)[number]["id"];
