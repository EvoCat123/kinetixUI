import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gradientWavesSource } from "@/generated/gradientWavesSource";
import { kitRuntimeSource } from "@/generated/kitRuntimeSource";
import { shaderRuntimeSource } from "@/generated/shaderRuntimeSource";

describe("generated component source", () => {
  it("matches src/components/GradientWaves.tsx exactly (run `npm run gen` if this fails)", () => {
    const onDisk = readFileSync(new URL("../components/GradientWaves.tsx", import.meta.url), "utf8");
    expect(gradientWavesSource).toBe(onDisk);
  });

  it("matches src/lib/shaderRuntime.ts exactly (run `npm run gen` if this fails)", () => {
    const onDisk = readFileSync(new URL("./shaderRuntime.ts", import.meta.url), "utf8");
    expect(shaderRuntimeSource).toBe(onDisk);
  });

  it("matches src/lib/kitRuntime.ts exactly (run `npm run gen` if this fails)", () => {
    const onDisk = readFileSync(new URL("./kitRuntime.ts", import.meta.url), "utf8");
    expect(kitRuntimeSource).toBe(onDisk);
  });

  it("matches every src/components/kit/*.tsx exactly (run `npm run gen` if this fails)", () => {
    const dir = new URL("../components/kit/", import.meta.url);
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".tsx"))) {
      const onDisk = readFileSync(new URL(file, dir), "utf8");
      const generated = readFileSync(new URL(`../generated/kit/${file.replace(/\.tsx$/, ".ts")}`, import.meta.url), "utf8");
      // The generated file is `export const source: string = <JSON string>;`
      const json = generated.slice(generated.indexOf("= ") + 2, generated.lastIndexOf(";"));
      expect(JSON.parse(json), file).toBe(onDisk);
    }
  });
});
