import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kitRuntimeSource } from "@/generated/kitRuntimeSource";
import { syntaxErrors, typeErrors } from "@/lib/exportTypeCheck";
import { KIT_DEMOS, KIT_SECTIONS } from "@/lib/kit";
import { buildKitAiPrompt, buildKitComponent, kitRuntimeCode } from "@/lib/kitExport";
import { KIT_SOURCE_NAMES } from "@/lib/kitSources";

const kitDir = new URL("../components/kit/", import.meta.url);
const onDisk = (name: string) => readFileSync(new URL(`${name}.tsx`, kitDir), "utf8");

describe("kit sections", () => {
  it("are the nine kinds of component, two components each", () => {
    expect(KIT_SECTIONS.map((s) => s.title)).toEqual([
      "ScratchCard",
      "XRayLens",
      "PolaroidDevelop",
      "BubbleChat",
      "ShutterCard",
      "TapeDeck",
      "HeatTouch",
      "MagnetBoard",
      "Wallpapers",
    ]);
    for (const section of KIT_SECTIONS) expect(section.demos).toHaveLength(2);
  });

  it("have unique ids and component names, each with a file, a copy loader and a card in its section", () => {
    expect(new Set(KIT_DEMOS.map((d) => d.id)).size).toBe(KIT_DEMOS.length);
    expect(new Set(KIT_DEMOS.map((d) => d.componentName)).size).toBe(KIT_DEMOS.length);
    const files = readdirSync(kitDir).filter((f) => f.endsWith(".tsx"));
    expect(files.sort()).toEqual(KIT_DEMOS.map((d) => `${d.componentName}.tsx`).sort());
    expect([...KIT_SOURCE_NAMES].sort()).toEqual(KIT_DEMOS.map((d) => d.componentName).sort());
    const pageSrc = readFileSync(new URL("../components/KitGallery.tsx", import.meta.url), "utf8");
    for (const section of KIT_SECTIONS) {
      const start = pageSrc.indexOf(`<ComponentSection id="${section.id}">`);
      expect(start, `the gallery has a ${section.id} section`).toBeGreaterThan(-1);
      const body = pageSrc.slice(start, pageSrc.indexOf("</ComponentSection>", start));
      for (const d of section.demos) {
        expect(body, `${section.id} shows ${d.id}`).toContain(`<KitCard id="${d.id}">`);
        expect(body, `${section.id} renders ${d.componentName}`).toContain(`<${d.componentName} />`);
      }
    }
  });

  it("mark exactly the components that use WebGL, so those run only while on screen", () => {
    for (const d of KIT_DEMOS) {
      expect(/canvasGL\(|getContext\(["']webgl/.test(onDisk(d.componentName)), d.componentName).toBe(Boolean(d.webgl));
    }
  });

  it("are finished: no component is still a placeholder", () => {
    for (const d of KIT_DEMOS) expect(onDisk(d.componentName), d.componentName).not.toContain("PLACEHOLDER");
  });
});

describe("buildKitComponent", () => {
  it("pastes the runtime in place of its import, leaving React as the only import", () => {
    for (const d of KIT_DEMOS) {
      const src = buildKitComponent(onDisk(d.componentName), kitRuntimeSource);
      expect(src, d.componentName).not.toContain("@/");
      expect(src, d.componentName).toContain(kitRuntimeCode(kitRuntimeSource));
      const imports = [...src.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]);
      expect(new Set(imports), d.componentName).toEqual(new Set(["react"]));
      expect(src.startsWith('"use client";'), d.componentName).toBe(true);
      expect(src, d.componentName).toContain(`export function ${d.componentName}(`);
      expect(src, d.componentName).toContain(`export default ${d.componentName};`);
    }
  });

  it("keeps a $ in the code as it is", () => {
    const fake = `"use client";\nimport { kitMount } from "@/lib/kitRuntime";\nconst price = "$1,000 $& $1";\n`;
    expect(buildKitComponent(fake, kitRuntimeSource)).toContain('const price = "$1,000 $& $1";');
  });

  it("refuses a component that doesn't import the runtime on one line", () => {
    expect(() => buildKitComponent(`"use client";\nexport const x = 1;\n`, kitRuntimeSource)).toThrow();
  });

  it("compiles every component", () => {
    for (const d of KIT_DEMOS) {
      const src = buildKitComponent(onDisk(d.componentName), kitRuntimeSource);
      expect(syntaxErrors(src, `${d.componentName}.tsx`), d.componentName).toEqual([]);
    }
  });

  it(
    "type-checks every component strictly, as if pasted into a fresh React project",
    () => {
      const files: Record<string, string> = {};
      for (const d of KIT_DEMOS) {
        files[`${d.componentName}.tsx`] = buildKitComponent(onDisk(d.componentName), kitRuntimeSource);
        files[`Use${d.componentName}.tsx`] = `import { ${d.componentName} } from "./${d.componentName}";\n\nexport default function Page() {\n  return (\n    <div style={{ width: 640, height: 460 }}>\n      <${d.componentName} />\n    </div>\n  );\n}\n`;
      }
      expect(typeErrors(files)).toEqual([]);
    },
    60000
  );
});

describe("buildKitAiPrompt", () => {
  it("names the component, its kind and the file to make, with the code inside", () => {
    const section = KIT_SECTIONS[0];
    const demo = section.demos[0];
    const prompt = buildKitAiPrompt(demo, section, "// the code\n");
    expect(prompt).toContain(`"${demo.name}" component (${section.title})`);
    expect(prompt).toContain(`Create \`${demo.componentName}.tsx\``);
    expect(prompt).toContain("https://evocat123.github.io/kinetixUI/components/#scratch-card");
    expect(prompt).toContain("```tsx\n// the code\n```");
  });

  it("mentions sound only for the components that play it", () => {
    const tape = KIT_SECTIONS.find((s) => s.id === "tape-deck")!;
    expect(buildKitAiPrompt(tape.demos[0], tape, "")).toContain("plays sound");
    expect(buildKitAiPrompt(KIT_SECTIONS[0].demos[0], KIT_SECTIONS[0], "")).not.toContain("plays sound");
  });
});
