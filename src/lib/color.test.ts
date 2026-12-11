import { describe, expect, it } from "vitest";
import { formatColor, hexToHsv, hsvToHex, normalizeHex, parseColor, textOn } from "@/lib/color";

describe("normalizeHex", () => {
  it("accepts 3 and 6 digits, with or without #, in any case", () => {
    expect(normalizeHex("#D6F2EF")).toBe("#d6f2ef");
    expect(normalizeHex("d6f2ef")).toBe("#d6f2ef");
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    expect(normalizeHex(" fff ")).toBe("#ffffff");
  });

  it("rejects anything else", () => {
    for (const bad of ["", "#", "#abcd", "#ggg000", "12345", "#1234567"]) expect(normalizeHex(bad), bad).toBeNull();
  });
});

describe("hsv", () => {
  it("round-trips every colour the picker can land on", () => {
    for (const hex of ["#000000", "#ffffff", "#d6f2ef", "#ff1e1e", "#7c3aed", "#808080", "#0f766e", "#fef3c7"]) {
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
    }
  });

  it("puts pure colours where the picker draws them", () => {
    expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv("#00ff00")).toEqual({ h: 120, s: 1, v: 1 });
    expect(hexToHsv("#0000ff")).toEqual({ h: 240, s: 1, v: 1 });
    expect(hsvToHex({ h: 360, s: 1, v: 1 })).toBe("#ff0000");
    expect(hsvToHex({ h: 200, s: 0, v: 1 })).toBe("#ffffff");
    expect(hsvToHex({ h: 200, s: 1, v: 0 })).toBe("#000000");
  });
});

describe("formatColor", () => {
  it("writes hex, rgb and hsl", () => {
    expect(formatColor("#D6F2EF", "hex")).toBe("#d6f2ef");
    expect(formatColor("#d6f2ef", "rgb")).toBe("214, 242, 239");
    expect(formatColor("#ff0000", "hsl")).toBe("0, 100%, 50%");
    expect(formatColor("#808080", "hsl")).toBe("0, 0%, 50%");
  });
});

describe("parseColor", () => {
  it("reads each format back", () => {
    expect(parseColor("#d6f2ef")).toBe("#d6f2ef");
    expect(parseColor("214, 242, 239", "rgb")).toBe("#d6f2ef");
    expect(parseColor("0, 100%, 50%", "hsl")).toBe("#ff0000");
    expect(parseColor(formatColor("#7c3aed", "hsl"), "hsl")).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("takes pasted rgb(…), hsl(…) and #hex whatever the field shows", () => {
    expect(parseColor("rgb(214, 242, 239)", "hex")).toBe("#d6f2ef");
    expect(parseColor("hsl(120 100% 50%)", "rgb")).toBe("#00ff00");
    expect(parseColor("#00f", "hsl")).toBe("#0000ff");
  });

  it("does not read half-typed numbers as hex", () => {
    expect(parseColor("123", "rgb")).toBeNull();
    expect(parseColor("12, 34", "rgb")).toBeNull();
    expect(parseColor("300, 0, 0", "rgb")).toBeNull();
    expect(parseColor("0, 140%, 50%", "hsl")).toBeNull();
    expect(parseColor("#12", "hex")).toBeNull();
  });
});

describe("textOn", () => {
  it("picks whichever of black or white reads better", () => {
    expect(textOn("#000000")).toBe("#ffffff");
    expect(textOn("#27272a")).toBe("#ffffff");
    expect(textOn("#4338ca")).toBe("#ffffff");
    expect(textOn("#ffffff")).toBe("#000000");
    expect(textOn("#fb923c")).toBe("#000000");
    expect(textOn("#10b981")).toBe("#000000");
  });
});
