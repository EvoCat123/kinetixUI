import { describe, expect, it } from "vitest";
import { ANIMATIONS } from "@/lib/animations";
import { THEME_MAP, WAVE_THEMES } from "@/lib/themes";

describe("ANIMATIONS", () => {
  it("lists Gradient Waves, linking to its studio on the homepage with the real preset count", () => {
    const waves = ANIMATIONS.find((a) => a.id === "gradient-waves");
    expect(waves).toBeDefined();
    expect(waves!.name).toBe("Gradient Waves");
    expect(waves!.href).toBe("/");
    expect(waves!.presetCount).toBe(WAVE_THEMES.length);
    expect(waves!.preview.bg).toBe(THEME_MAP.ocean.bg);
  });

  it("has unique ids", () => {
    const ids = ANIMATIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
