const KEY = "kinetixui:snow";
const EVENT = "kinetixui:snow";

/** Whether the falling snow and the snow piles are on. On unless the visitor switched them off. */
export function readSnowOn(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

/** Switches the snow on or off on every page, and remembers it for the next visit. */
export function writeSnowOn(on: boolean): void {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Private mode or storage full: it still switches for this page.
  }
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** Calls back whenever the snow is switched, here or in another tab. Returns the unsubscribe. */
export function onSnowChange(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) callback();
  };
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}
