import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kitRuntimeSource } from "@/generated/kitRuntimeSource";
import { syntaxErrors, typeErrors } from "@/lib/exportTypeCheck";
import { KIT_DEMOS, KIT_PAGES } from "@/lib/kit";
import { buildKitAiPrompt, buildKitComponent, kitRuntimeCode } from "@/lib/kitExport";
import { KIT_SOURCE_NAMES } from "@/lib/kitSources";
import { NAV_ITEMS } from "@/lib/nav";

const kitDir = new URL("../components/kit/", import.meta.url);
const onDisk = (name: string) => readFileSync(new URL(`${name}.tsx`, kitDir), "utf8");

describe("kit pages", () => {
  it("cover every header page after Animations, two components each", () => {
    expect(KIT_PAGES.map((p) => p.id)).toEqual(NAV_ITEMS.filter((n) => n.id !== "animations").map((n) => n.id));
    for (const page of KIT_PAGES) expect(page.demos).toHaveLength(2);
  });

  it("have unique ids and component names, each with a file, a copy loader and a card on its page", () => {
    expect(new Set(KIT_DEMOS.map((d) => d.id)).size).toBe(KIT_DEMOS.length);
    expect(new Set(KIT_DEMOS.map((d) => d.componentName)).size).toBe(KIT_DEMOS.length);
    const files = readdirSync(kitDir).filter((f) => f.endsWith(".tsx"));
    expect(files.sort()).toEqual(KIT_DEMOS.map((d) => `${d.componentName}.tsx`).sort());
    expect([...KIT_SOURCE_NAMES].sort()).toEqual(KIT_DEMOS.map((d) => d.componentName).sort());
    for (const page of KIT_PAGES) {
      const pageSrc = readFileSync(new URL(`../app/${page.id}/page.tsx`, import.meta.url), "utf8");
      for (const d of page.demos) {
        expect(pageSrc, `${page.id} shows ${d.id}`).toContain(`<KitCard id="${d.id}">`);
        expect(pageSrc, `${page.id} renders ${d.componentName}`).toContain(`<${d.componentName} />`);
      }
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
  it("names the component, its page and the file to make, with the code inside", () => {
    const page = KIT_PAGES[0];
    const demo = page.demos[0];
    const prompt = buildKitAiPrompt(demo, page, "// the code\n");
    expect(prompt).toContain(`"${demo.name}" component (${page.title})`);
    expect(prompt).toContain(`Create \`${demo.componentName}.tsx\``);
    expect(prompt).toContain("https://evocat123.github.io/kinetixUI/scratch-card/");
    expect(prompt).toContain("```tsx\n// the code\n```");
  });

  it("mentions sound only for the components that play it", () => {
    const tape = KIT_PAGES.find((p) => p.id === "tape-deck")!;
    expect(buildKitAiPrompt(tape.demos[0], tape, "")).toContain("plays sound");
    expect(buildKitAiPrompt(KIT_PAGES[0].demos[0], KIT_PAGES[0], "")).not.toContain("plays sound");
  });
});
