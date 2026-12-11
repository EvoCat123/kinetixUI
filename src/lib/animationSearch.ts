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
