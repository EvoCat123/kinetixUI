import { describe, expect, it } from "vitest";
import { ANIMATIONS, defaultConfig, type ShaderConfig } from "@/lib/animations";
import { syntaxErrors, typeErrors } from "@/lib/exportTypeCheck";
import { buildAiPrompt, buildShaderComponent, buildShaderUsage } from "@/lib/shaderExport";

const chrome = ANIMATIONS.find((a) => a.id === "liquid-chrome")!;

function tuned(): ShaderConfig {
  const cfg = defaultConfig(chrome, "ocean");
  cfg.bg = "#010203";
  cfg.colors = ["#111111", "#222222", "#eeeeee", "#ff00aa"];
  cfg.params = { warp: 1.25, speed: 0.35, gloss: 0.42, scale: 2.5 };
  cfg.mouse = 1.5;
  cfg.grain = 0.1;
  cfg.autopilot = false;
  return cfg;
}

describe("buildShaderComponent", () => {
  it("bakes the visitor's values into the defaults", () => {
    const src = buildShaderComponent(chrome, tuned());
    expect(src).toContain('bg: "#010203"');
    expect(src).toContain('colors: ["#111111", "#222222", "#eeeeee", "#ff00aa"] as [string, string, string, string],');
    expect(src).toContain("/** [shadow, body, shine, glint] */");
    expect(src).toContain("colors?: [string, string, string, string];");
    expect(src).toContain("warp: 1.25,");
    expect(src).toContain("speed: 0.35,");
    expect(src).toContain("gloss: 0.42,");
    expect(src).toContain("scale: 2.5,");
    expect(src).toContain("mouse: 1.5,");
    expect(src).toContain("grain: 0.1,");
    expect(src).toContain("autopilot: false,");
  });

  it("passes the controls to the shader in slot order", () => {
    const src = buildShaderComponent(chrome, tuned());
    expect(src).toContain("speed: speed,");
    expect(src).toContain("params: [warp, gloss, scale],");
  });

  it.each(ANIMATIONS.map((a) => [a.componentName, a] as const))(
    "%s is a standalone client component that needs only React",
    (_, a) => {
      const src = buildShaderComponent(a, defaultConfig(a));
      expect(src.startsWith('"use client";')).toBe(true);
      expect(src).toContain(`export function ${a.componentName}(`);
      expect(src).toContain(`export default ${a.componentName};`);
      expect(src).toContain("function useKinetixShader(");
      expect(src).toContain("void main()");
      expect(src).not.toContain("@/");
      expect(src).not.toContain("kinetix:runtime");
      expect(src.match(/^import /gm)).toHaveLength(1);
      expect(syntaxErrors(src, `${a.componentName}.tsx`)).toEqual([]);
    }
  );

  it(
    "type-checks strictly, with its Hero.tsx, as if pasted into a fresh React project",
    () => {
      const files: Record<string, string> = {};
      for (const a of ANIMATIONS) {
        const cfg = defaultConfig(a);
        files[`${a.componentName}.tsx`] = buildShaderComponent(a, cfg);
        files[`${a.componentName}Hero.tsx`] = buildShaderUsage(a, cfg);
      }
      expect(typeErrors(files)).toEqual([]);
    },
    30000
  );
});

describe("buildShaderUsage", () => {
  it("imports the component and passes every value as a prop inside a box with a height", () => {
    const src = buildShaderUsage(chrome, tuned());
    expect(src).toContain('import { LiquidChrome } from "./LiquidChrome";');
    expect(src).toContain('bg="#010203"');
    expect(src).toContain("warp={1.25}");
    expect(src).toContain("scale={2.5}");
    expect(src).toContain("autopilot={false}");
    expect(src).toMatch(/height:/);
    expect(syntaxErrors(src, "Hero.tsx")).toEqual([]);
  });
});

describe("buildAiPrompt", () => {
  it("explains setup, lists the props with current values and includes the whole component", () => {
    const cfg = tuned();
    const prompt = buildAiPrompt(chrome, cfg);
    expect(prompt).toContain("Liquid Chrome");
    expect(prompt).toContain("LiquidChrome.tsx");
    expect(prompt).toContain("`warp` (0 – 2)");
    expect(prompt).toContain("Now 1.25.");
    expect(prompt).toContain("```tsx\n" + buildShaderComponent(chrome, cfg) + "```");
  });
});
