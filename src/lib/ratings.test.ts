import { describe, expect, it } from "vitest";
import { ANIMATIONS } from "@/lib/animations";
import { KIT_DEMOS } from "@/lib/kit";
import { RATINGS } from "@/lib/ratings";

describe("RATINGS", () => {
  const ids = [...ANIMATIONS.map((a) => a.id), ...KIT_DEMOS.map((d) => d.id)];

  it("scores every animation and interactive component, and nothing else", () => {
    expect(Object.keys(RATINGS).sort()).toEqual([...ids].sort());
  });

  it("gives each a whole score from 1 to 10", () => {
    for (const id of ids) {
      const score = RATINGS[id];
      expect(Number.isInteger(score) && score >= 1 && score <= 10, `${id}: ${score}`).toBe(true);
    }
  });
});
