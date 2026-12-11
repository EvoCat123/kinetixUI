import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gradientWavesSource } from "@/generated/gradientWavesSource";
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
});
