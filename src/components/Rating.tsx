import { Star } from "lucide-react";
import { RATINGS } from "@/lib/ratings";

/** A card's score out of 10 ("★ 9/10"), from src/lib/ratings.ts. Nothing shows for an id with no score. */
export function Rating({ id }: { id: string }) {
  const score = RATINGS[id];
  if (score === undefined) return null;
  return (
    <span className="flex shrink-0 items-center gap-1 text-[14px] font-semibold tabular-nums text-white">
      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden />
      <span aria-hidden>
        {score}
        <span className="font-medium text-zinc-500">/10</span>
      </span>
      <span className="sr-only">Rated {score} out of 10</span>
    </span>
  );
}
