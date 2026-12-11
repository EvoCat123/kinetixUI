import { describe, expect, it } from "vitest";
import { ANIMATIONS, defaultConfig } from "@/lib/animations";
import { decodeShareState, encodeShareState } from "@/lib/shareState";

const warp = ANIMATIONS.find((a) => a.id === "hyperspeed-warp")!;

describe("share links", () => {
  it("round-trip every setting, every colour included", () => {
    const cfg = defaultConfig(warp, "ocean");
    cfg.bg = "#0a0b0c";
    cfg.colors = ["#123456", "#abcdef", "#fedcba", "#00ff88"];
    cfg.params = { speed: 1.25, density: 0.5, streakWidth: 2, glow: 1.6 };
    cfg.mouse = 0.5;
    cfg.grain = 0.6;
    cfg.autopilot = false;
    cfg.paused = true;

    const decoded = decodeShareState(`?${encodeShareState(warp, cfg)}`);
    expect(decoded?.anim.id).toBe("hyperspeed-warp");
    expect(decoded?.config).toEqual(cfg);
  });

  it("still open links from before the extra colours, keeping the preset's for the rest", () => {
    const decoded = decodeShareState("?a=hyperspeed-warp&t=ocean&c=123456-abcdef-fedcba");
    expect(decoded?.config.colors).toEqual(["#123456", "#abcdef", "#fedcba", "#e0f2fe"]);
  });

  it("ignore an unknown or removed animation", () => {
    expect(decodeShareState("?a=nope")).toBeNull();
    expect(decodeShareState("?a=thermal-led")).toBeNull();
    expect(decodeShareState("")).toBeNull();
  });

  it("fall back to defaults for bad or out-of-range values", () => {
    const decoded = decodeShareState(
      "?a=hyperspeed-warp&t=bogus&bg=zzz&c=1-2-3&streakWidth=9999&speed=abc&glow="
    );
    const fallback = defaultConfig(warp);
    expect(decoded?.config.theme).toBe(warp.defaultTheme);
    expect(decoded?.config.bg).toBe(fallback.bg);
    expect(decoded?.config.colors).toEqual(fallback.colors);
    expect(decoded?.config.params.streakWidth).toBe(4);
    expect(decoded?.config.params.speed).toBe(fallback.params.speed);
    expect(decoded?.config.params.glow).toBe(fallback.params.glow);
  });

  it("open with just an animation id", () => {
    const decoded = decodeShareState("?a=hyperspeed-warp");
    const a = ANIMATIONS.find((x) => x.id === "hyperspeed-warp")!;
    expect(decoded?.config).toEqual(defaultConfig(a));
  });
});
