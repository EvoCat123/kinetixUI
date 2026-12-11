import { normalizeHex } from "@/lib/color";
import { THEME_MAP } from "@/lib/themes";

const KEY = "kinetixui:home-accent";

/** The homepage's main wave colour before anyone changes it (Halos). */
export const DEFAULT_HOME_ACCENT = THEME_MAP.halos.colors[1];

/** The colour last chosen on the homepage, so other pages can light up in it. */
export function readHomeAccent(): string {
  try {
    return normalizeHex(window.localStorage.getItem(KEY) ?? "") ?? DEFAULT_HOME_ACCENT;
  } catch {
    return DEFAULT_HOME_ACCENT;
  }
}

export function writeHomeAccent(hex: string): void {
  const clean = normalizeHex(hex);
  if (!clean) return;
  try {
    window.localStorage.setItem(KEY, clean);
  } catch {
    // Private mode or storage full: other pages keep the default.
  }
}

/** Calls back with the new colour when the homepage in another tab changes it. Returns the unsubscribe. */
export function onHomeAccentChange(callback: (hex: string) => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) callback(readHomeAccent());
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
