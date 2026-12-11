/**
 * The browser's own full screen, with Safari's prefixed API too. Where neither works (iPhone Safari, an iframe
 * without permission), requestNativeFullscreen resolves false and the page shows its own full-window view instead.
 */

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => void;
};
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => void };

/** The element shown full screen by the browser, if any. */
export function fullscreenElement(): Element | null {
  const d = document as FsDocument;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

/** Asks the browser to show `el` full screen. Call it straight from a click. True if it did. */
export async function requestNativeFullscreen(el: HTMLElement): Promise<boolean> {
  const d = document as FsDocument;
  const e = el as FsElement;
  try {
    if (d.fullscreenEnabled && typeof e.requestFullscreen === "function") {
      await e.requestFullscreen();
      return true;
    }
    if (d.webkitFullscreenEnabled && typeof e.webkitRequestFullscreen === "function") {
      e.webkitRequestFullscreen();
      // The prefixed call returns nothing: give the browser a moment to switch, then look.
      await new Promise((resolve) => setTimeout(resolve, 150));
      return fullscreenElement() === el;
    }
  } catch {
    // Refused: no permission, or not from a click.
  }
  return false;
}

/** Leaves the browser's full screen, if it's on. */
export function exitNativeFullscreen(): void {
  const d = document as FsDocument;
  if (d.fullscreenElement && typeof d.exitFullscreen === "function") void d.exitFullscreen().catch(() => {});
  else if (d.webkitFullscreenElement && typeof d.webkitExitFullscreen === "function") d.webkitExitFullscreen();
}
