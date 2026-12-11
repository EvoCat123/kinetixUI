import { describe, expect, it } from "vitest";
import { animationIdFromPath, animationsPath, isOldGalleryPath } from "@/lib/animationRoutes";

describe("animation routes", () => {
  it("reads the animation from its path, with or without a trailing slash or base path", () => {
    expect(animationIdFromPath("/animations/liquid-chrome/")).toBe("liquid-chrome");
    expect(animationIdFromPath("/animations/liquid-chrome")).toBe("liquid-chrome");
    expect(animationIdFromPath("/kinetixUI/animations/hyperspeed-warp/")).toBe("hyperspeed-warp");
  });

  it("treats the gallery and unknown animations as the gallery", () => {
    expect(animationIdFromPath("/components/")).toBeNull();
    expect(animationIdFromPath("/animations/")).toBeNull();
    expect(animationIdFromPath("/animations")).toBeNull();
    expect(animationIdFromPath("/animations/thermal-led/")).toBeNull();
    expect(animationIdFromPath("/")).toBeNull();
  });

  it("builds paths under the same base path as the current page, with the gallery at /components/", () => {
    expect(animationsPath("neon-topography", "/components/")).toBe("/animations/neon-topography/");
    expect(animationsPath(null, "/animations/neon-topography/")).toBe("/components/");
    expect(animationsPath("liquid-chrome", "/kinetixUI/components/")).toBe("/kinetixUI/animations/liquid-chrome/");
    expect(animationsPath(null, "/kinetixUI/animations/liquid-chrome/")).toBe("/kinetixUI/components/");
    expect(animationsPath(null, "/kinetixUI/animations/")).toBe("/kinetixUI/components/");
  });

  it("knows the gallery's old address", () => {
    expect(isOldGalleryPath("/animations/")).toBe(true);
    expect(isOldGalleryPath("/kinetixUI/animations")).toBe(true);
    expect(isOldGalleryPath("/components/")).toBe(false);
    expect(isOldGalleryPath("/animations/liquid-chrome/")).toBe(false);
  });
});
