import { describe, expect, it } from "vitest";
import { animationIdFromPath, animationsPath } from "@/lib/animationRoutes";

describe("animation routes", () => {
  it("reads the animation from its path, with or without a trailing slash or base path", () => {
    expect(animationIdFromPath("/animations/liquid-chrome/")).toBe("liquid-chrome");
    expect(animationIdFromPath("/animations/liquid-chrome")).toBe("liquid-chrome");
    expect(animationIdFromPath("/kinetixUI/animations/hyperspeed-warp/")).toBe("hyperspeed-warp");
  });

  it("treats the gallery and unknown animations as the gallery", () => {
    expect(animationIdFromPath("/animations/")).toBeNull();
    expect(animationIdFromPath("/animations")).toBeNull();
    expect(animationIdFromPath("/animations/thermal-led/")).toBeNull();
    expect(animationIdFromPath("/")).toBeNull();
  });

  it("builds paths under the same base path as the current page", () => {
    expect(animationsPath("neon-topography", "/animations/")).toBe("/animations/neon-topography/");
    expect(animationsPath(null, "/animations/neon-topography/")).toBe("/animations/");
    expect(animationsPath("liquid-chrome", "/kinetixUI/animations/")).toBe("/kinetixUI/animations/liquid-chrome/");
    expect(animationsPath(null, "/kinetixUI/animations/liquid-chrome/")).toBe("/kinetixUI/animations/");
  });
});
