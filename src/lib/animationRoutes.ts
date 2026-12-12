import { ANIMATION_MAP } from "@/lib/animations";
import { KIT_DEMOS } from "@/lib/kit";

/** Which animation a path opens ("/animations/liquid-chrome/" → "liquid-chrome"), or null for the gallery. */
export function animationIdFromPath(pathname: string): string | null {
  const m = pathname.match(/\/animations\/([^/?#]+)\/?$/);
  return m && ANIMATION_MAP[m[1]] ? m[1] : null;
}

/**
 * The gallery's path (/components/, id null) or one animation's (/animations/<id>/), keeping whatever the site is
 * served under (GitHub Pages puts it under /kinetixUI). `currentPath` is the page's current path, which tells us
 * that prefix.
 */
export function animationsPath(id: string | null, currentPath: string): string {
  const m = currentPath.match(/^(.*?)\/(?:animations|components)(?:\/|$)/);
  const base = m ? m[1] : "";
  return id ? `${base}/animations/${id}/` : `${base}/components/`;
}

/** The gallery's old address (/animations/), which now shows the same gallery as /components/. */
export function isOldGalleryPath(pathname: string): boolean {
  return /\/animations\/?$/.test(pathname);
}

/** Which interactive component a path opens ("/components/gold-foil-ticket/" → "gold-foil-ticket"), or null. */
export function kitIdFromPath(pathname: string): string | null {
  const m = pathname.match(/\/components\/([^/?#]+)\/?$/);
  return m && KIT_DEMOS.some((d) => d.id === m[1]) ? m[1] : null;
}

/** One interactive component's page (/components/<id>/), keeping the prefix the site is served under. */
export function kitPath(id: string, currentPath: string): string {
  return `${animationsPath(null, currentPath)}${id}/`;
}
