/** Undo and redo for the Lab. Changes with the same key in quick succession (one drag) count as one step. */

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** The key of the last change, and when it happened. */
  key: string | null;
  at: number;
}

const LIMIT = 120;
/** Changes with the same key this close together are one step. */
const MERGE_MS = 900;

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [], key: null, at: 0 });

export function commit<T>(h: History<T>, next: T, key: string | null = null, now = Date.now()): History<T> {
  if (next === h.present) return h;
  if (key !== null && key === h.key && now - h.at < MERGE_MS) return { ...h, present: next, at: now };
  return { past: [...h.past, h.present].slice(-LIMIT), present: next, future: [], key, at: now };
}

export function undo<T>(h: History<T>): History<T> {
  if (!h.past.length) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future], key: null, at: 0 };
}

export function redo<T>(h: History<T>): History<T> {
  if (!h.future.length) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), key: null, at: 0 };
}
