import path from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";
import { ANIMATIONS, defaultConfig, type ShaderConfig } from "@/lib/animations";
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

function syntaxErrors(src: string, fileName: string) {
  const out = ts.transpileModule(src, {
    fileName,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  });
  return (out.diagnostics ?? []).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
}

/** Full strict type-check of generated files, as if pasted into a fresh React project. */
function typeErrors(files: Record<string, string>) {
  const root = path.join(process.cwd(), "__kinetix_export_check__");
  const options: ts.CompilerOptions = {
    strict: true,
    noEmit: true,
    jsx: ts.JsxEmit.ReactJSX,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ["lib.es2020.d.ts", "lib.dom.d.ts"],
    types: [],
    skipLibCheck: true,
  };
  const inMemory = new Map(Object.entries(files).map(([name, src]) => [path.join(root, name), src]));
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  host.getSourceFile = (name, lang, ...rest) =>
    inMemory.has(name) ? ts.createSourceFile(name, inMemory.get(name)!, lang) : getSourceFile(name, lang, ...rest);
  host.fileExists = (name) => inMemory.has(name) || fileExists(name);
  host.readFile = (name) => inMemory.get(name) ?? readFile(name);
  const directoryExists = host.directoryExists?.bind(host);
  host.directoryExists = (dir) => dir === root || (directoryExists ? directoryExists(dir) : true);
  const program = ts.createProgram([...inMemory.keys()], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .map((d) => `${d.file ? path.basename(d.file.fileName) : ""}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`);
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
