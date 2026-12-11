import { describe, expect, it } from "vitest";
import { ANIMATIONS } from "@/lib/animations";

describe("ANIMATIONS", () => {
  it("leaves out Gradient Waves, which is the homepage", () => {
    expect(ANIMATIONS.find((a) => a.id === "gradient-waves")).toBeUndefined();
    expect(ANIMATIONS.find((a) => a.href === "/")).toBeUndefined();
  });

  it("has unique ids", () => {
    const ids = ANIMATIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
