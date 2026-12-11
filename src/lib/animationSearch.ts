import type { AnimationDef } from "@/lib/animations";

/**
 * The animations that match a search, in their usual order. Every word typed must appear in the name, category,
 * tagline, description or component name; case is ignored. An empty search matches everything.
 */
export function searchAnimations<T extends Pick<AnimationDef, "name" | "category" | "tagline" | "description" | "componentName">>(
  list: T[],
  query: string
): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return list;
  return list.filter((a) => {
    const text = [a.name, a.category, a.tagline, a.description, a.componentName].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** Every category in the list, once each, in the order they first appear (the gallery's order). */
export function animationCategories<T extends Pick<AnimationDef, "category">>(list: T[]): string[] {
  return [...new Set(list.map((a) => a.category))];
}

/** The animations on one category's shelf, in their usual order. null keeps them all. */
export function inCategory<T extends Pick<AnimationDef, "category">>(list: T[], category: string | null): T[] {
  return category === null ? list : list.filter((a) => a.category === category);
}
