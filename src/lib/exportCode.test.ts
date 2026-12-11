import { describe, expect, it } from "vitest";
import ts from "typescript";
import { buildComponentSource, buildUsageSnippet, type WaveConfig } from "@/lib/exportCode";
import { hexToRgb } from "@/components/GradientWaves";

const ocean: WaveConfig = {
  bg: "#040917",
  colors: ["#1d4ed8", "#38bdf8", "#e0f2fe"],
  amplitude: 1.9,
  swell: 26,
  lightAngle: 64,
  speed: 0.18,
};

function syntaxErrors(src: string, fileName: string) {
  const out = ts.transpileModule(src, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  });
  return (out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

describe("buildComponentSource", () => {
  it("bakes the visitor's values into the defaults", () => {
    const src = buildComponentSource(ocean);
    expect(src).toContain('bg: "#040917"');
    expect(src).toContain('"#38bdf8"');
    expect(src).toContain("amplitude: 1.9");
    expect(src).toContain("swell: 26");
    expect(src).toContain("lightAngle: 64");
    expect(src).toContain("speed: 0.18");
    expect(src).not.toContain('"#120905"');
  });

  it("is a standalone client component that needs only React", () => {
    const src = buildComponentSource(ocean);
    expect(src.startsWith('"use client";')).toBe(true);
    expect(src).toContain("export function GradientWaves");
    expect(src).not.toContain("@/");
    expect(src).not.toContain("framer-motion");
    expect(src).not.toMatch(/className="[^"]*\b(absolute|inset-0)\b/);
  });

  it("has no syntax errors", () => {
    expect(syntaxErrors(buildComponentSource(ocean), "GradientWaves.tsx")).toEqual([]);
  });
});

describe("buildUsageSnippet", () => {
  it("imports the component and passes every value as a prop inside a box with a height", () => {
    const src = buildUsageSnippet(ocean);
    expect(src).toContain('import { GradientWaves } from "./GradientWaves";');
    expect(src).toContain('bg="#040917"');
    expect(src).toContain('colors={["#1d4ed8", "#38bdf8", "#e0f2fe"]}');
    expect(src).toContain("amplitude={1.9}");
    expect(src).toContain("swell={26}");
    expect(src).toContain("lightAngle={64}");
    expect(src).toContain("speed={0.18}");
    expect(src).toMatch(/height:/);
  });

  it("has no syntax errors", () => {
    expect(syntaxErrors(buildUsageSnippet(ocean), "Hero.tsx")).toEqual([]);
  });
});

describe("hexToRgb", () => {
  it("reads short and uppercase hex the same as long lowercase", () => {
    expect(hexToRgb("#FFF")).toEqual([1, 1, 1]);
    expect(hexToRgb("#ffffff")).toEqual([1, 1, 1]);
    expect(hexToRgb("38BDF8")).toEqual(hexToRgb("#38bdf8"));
  });
});
