import { describe, expect, it } from "vitest";
import { ANIMATIONS, defaultConfig } from "@/lib/animations";
import { decodeShareState, encodeShareState } from "@/lib/shareState";

const led = ANIMATIONS.find((a) => a.id === "thermal-led")!;

describe("share links", () => {
  it("round-trip every setting", () => {
    const cfg = defaultConfig(led, "ocean");
    cfg.bg = "#0a0b0c";
    cfg.colors = ["#123456", "#abcdef", "#fedcba"];
    cfg.params = { density: 50, speed: 1.25, heatRadius: 0.3, glow: 1.6 };
    cfg.mouse = 0.5;
    cfg.grain = 0.6;
    cfg.autopilot = false;
    cfg.paused = true;

    const decoded = decodeShareState(`?${encodeShareState(led, cfg)}`);
    expect(decoded?.anim.id).toBe("thermal-led");
    expect(decoded?.config).toEqual(cfg);
  });

  it("ignore an unknown animation", () => {
    expect(decodeShareState("?a=nope")).toBeNull();
    expect(decodeShareState("")).toBeNull();
  });

  it("fall back to defaults for bad or out-of-range values", () => {
    const decoded = decodeShareState("?a=thermal-led&t=bogus&bg=zzz&c=1-2-3&density=9999&speed=abc&glow=");
    const fallback = defaultConfig(led);
    expect(decoded?.config.theme).toBe(led.defaultTheme);
    expect(decoded?.config.bg).toBe(fallback.bg);
    expect(decoded?.config.colors).toEqual(fallback.colors);
    expect(decoded?.config.params.density).toBe(72);
    expect(decoded?.config.params.speed).toBe(fallback.params.speed);
    expect(decoded?.config.params.glow).toBe(fallback.params.glow);
  });

  it("open with just an animation id", () => {
    const decoded = decodeShareState("?a=hyperspeed-warp");
    const a = ANIMATIONS.find((x) => x.id === "hyperspeed-warp")!;
    expect(decoded?.config).toEqual(defaultConfig(a));
  });
});
