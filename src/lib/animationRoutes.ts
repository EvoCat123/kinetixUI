import { ANIMATION_MAP } from "@/lib/animations";

/** Which animation a path opens ("/animations/liquid-chrome/" → "liquid-chrome"), or null for the gallery. */
export function animationIdFromPath(pathname: string): string | null {
  const m = pathname.match(/\/animations\/([^/?#]+)\/?$/);
  return m && ANIMATION_MAP[m[1]] ? m[1] : null;
}

/**
 * The gallery's path (id null) or one animation's, keeping whatever the site is served under (GitHub Pages puts it
 * under /kinetixUI). `currentPath` is the page's current path, which tells us that prefix.
 */
export function animationsPath(id: string | null, currentPath: string): string {
  const i = currentPath.indexOf("/animations");
  const base = i > 0 ? currentPath.slice(0, i) : "";
  return `${base}/animations/${id ? `${id}/` : ""}`;
}
