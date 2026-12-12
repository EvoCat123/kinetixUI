import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kitRuntimeSource } from "@/generated/kitRuntimeSource";
import { syntaxErrors } from "@/lib/exportTypeCheck";
import { KIT_DEMOS } from "@/lib/kit";
import {
  KIT_COLOR_ROLES,
  decodeKitColors,
  encodeKitColors,
  kitColorsName,
  kitPresetColors,
  readKitColors,
  withKitColors,
} from "@/lib/kitColors";
import { buildKitComponent } from "@/lib/kitExport";

const onDisk = (name: string) => readFileSync(new URL(`../components/kit/${name}.tsx`, import.meta.url), "utf8");

describe("kit colours block", () => {
  const src = `"use client";\n\nexport const fooBarColors = {\n  /** The page. */\n  backdrop: "#1b1526",\n  foil: "#d9a943",\n};\n`;

  it("is read in order", () => {
    expect(readKitColors(src, "FooBar")).toEqual({ backdrop: "#1b1526", foil: "#d9a943" });
    expect(Object.keys(readKitColors(src, "FooBar")!)).toEqual(["backdrop", "foil"]);
  });

  it("is rewritten with picked colours, skipping unknown keys and bad values", () => {
    const out = withKitColors(src, "FooBar", { foil: "#ABCDEF", backdrop: "red", other: "#000000" });
    expect(readKitColors(out, "FooBar")).toEqual({ backdrop: "#1b1526", foil: "#abcdef" });
    expect(out).toContain("/** The page. */");
  });

  it("is null when missing or malformed", () => {
    expect(readKitColors(`export const x = 1;`, "FooBar")).toBeNull();
    expect(readKitColors(`export const fooBarColors = {\n  foil: "gold",\n};\n`, "FooBar")).toBeNull();
  });
});

describe("kit colours in a link", () => {
  const defaults = { wall: "#111111", ink: "#222222" };

  it("round-trips, in the swatches' order", () => {
    const value = encodeKitColors(defaults, { ink: "#abcdef", wall: "#000000" });
    expect(value).toBe("000000-abcdef");
    expect(decodeKitColors(defaults, value)).toEqual({ wall: "#000000", ink: "#abcdef" });
  });

  it("refuses links that don't fit the component", () => {
    expect(decodeKitColors(defaults, null)).toBeNull();
    expect(decodeKitColors(defaults, "000000")).toBeNull();
    expect(decodeKitColors(defaults, "000000-zzzzzz")).toBeNull();
  });
});

describe.each(KIT_DEMOS.map((d) => d.componentName))("%s colours", (name) => {
  const source = onDisk(name);
  const colors = readKitColors(source, name);
  const type = `${name}Colors`;

  it("has a block of 3 to 5 one-word colours, each #rrggbb", () => {
    expect(colors, `export const ${kitColorsName(name)} = { … };`).not.toBeNull();
    const keys = Object.keys(colors!);
    expect(keys.length).toBeGreaterThanOrEqual(3);
    expect(keys.length).toBeLessThanOrEqual(5);
    for (const k of keys) expect(k.length, k).toBeLessThanOrEqual(9);
  });

  it("exports the type and takes colors as a prop", () => {
    expect(source).toContain(`export type ${type} = typeof ${kitColorsName(name)};`);
    expect(source).toMatch(new RegExp(`colors\\?: Partial<${type}>;`));
  });

  it("gives every colour a role in the presets", () => {
    expect(Object.keys(KIT_COLOR_ROLES[name] ?? {})).toEqual(Object.keys(colors!));
    const ocean = kitPresetColors(name, colors!, "ocean");
    expect(Object.keys(ocean)).toEqual(Object.keys(colors!));
    expect(kitPresetColors(name, colors!, "original")).toEqual(colors);
  });

  it("copies with other colours and still compiles", () => {
    const picked = Object.fromEntries(Object.keys(colors!).map((k) => [k, "#123456"]));
    const changed = withKitColors(source, name, picked);
    expect(Object.values(readKitColors(changed, name)!)).toEqual(Object.keys(colors!).map(() => "#123456"));
    const file = buildKitComponent(changed, kitRuntimeSource);
    expect(syntaxErrors(file, `${name}.tsx`)).toEqual([]);
  });
});
