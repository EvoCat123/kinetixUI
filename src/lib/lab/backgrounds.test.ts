import { describe, expect, it } from "vitest";
import { bgRuntimeSource } from "@/generated/bgRuntimeSource";
import { syntaxErrors, typeErrors } from "@/lib/exportTypeCheck";
import {
  BG_PRESETS,
  FINISH_DEFS,
  buildFrag,
  defaultSettings,
  exportHtml,
  exportReact,
  parseSettings,
  shuffleColors,
  shuffleParams,
  toConfig,
} from "@/lib/lab/backgrounds";
import { BG_COLORS, BG_PARAMS } from "@/lib/lab/bgRuntime";

describe("backgrounds", () => {
  it("each fits the runtime, starts with Speed, and has defaults inside its ranges", () => {
    expect(new Set(BG_PRESETS.map((p) => p.id)).size).toBe(BG_PRESETS.length);
    for (const p of BG_PRESETS) {
      expect(p.params.length, p.id).toBeLessThanOrEqual(BG_PARAMS);
      expect(p.colors.length, p.id).toBeLessThanOrEqual(BG_COLORS);
      expect(p.params[0].key, p.id).toBe("speed");
      for (const d of [...p.params, ...FINISH_DEFS]) {
        expect(d.value, `${p.id}.${d.key}`).toBeGreaterThanOrEqual(d.min);
        expect(d.value, `${p.id}.${d.key}`).toBeLessThanOrEqual(d.max);
      }
      for (const pal of p.palettes) expect(pal.colors.length, `${p.id} ${pal.name}`).toBe(p.colors.length);
    }
  });

  it("defines every control and colour its shader reads", () => {
    for (const p of BG_PRESETS) {
      const frag = buildFrag(p);
      for (const name of new Set(p.body.match(/\b[PC]_[A-Z0-9]+\b/g) ?? [])) {
        expect(frag, `${p.id} uses ${name}`).toContain(`#define ${name} `);
      }
    }
  });

  it("reads saved settings safely", () => {
    const p = BG_PRESETS[0];
    expect(parseSettings(p, null)).toEqual(defaultSettings(p));
    const s = parseSettings(p, { colors: ["#ABC", 4], params: [99, "x"], finish: [-5] });
    expect(s.colors[0]).toBe("#aabbcc");
    expect(s.colors[1]).toBe(p.colors[1].value);
    expect(s.params[0]).toBe(p.params[0].max);
    expect(s.params[1]).toBe(p.params[1].value);
    expect(s.finish[0]).toBe(FINISH_DEFS[0].min);
    expect(toConfig(p, s).colors).toHaveLength(p.colors.length * 3);
  });

  it("shuffles into valid colours and values", () => {
    for (const p of BG_PRESETS) {
      for (const c of shuffleColors(p)) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      shuffleParams(p).forEach((v, i) => {
        expect(v).toBeGreaterThanOrEqual(p.params[i].min - 1e-9);
        expect(v).toBeLessThanOrEqual(p.params[i].max + 1e-9);
      });
    }
  });

  it("exports React that type-checks strictly", () => {
    for (const p of BG_PRESETS) {
      const src = exportReact(p, defaultSettings(p), bgRuntimeSource);
      expect(syntaxErrors(src, "Bg.tsx"), p.id).toEqual([]);
    }
    const p = BG_PRESETS[0];
    expect(typeErrors({ "Bg.tsx": exportReact(p, defaultSettings(p), bgRuntimeSource) })).toEqual([]);
  });

  it("exports HTML whose script is plain JavaScript", () => {
    const p = BG_PRESETS[0];
    const html = exportHtml(p, defaultSettings(p), bgRuntimeSource);
    const script = html.slice(html.indexOf("<script>") + 8, html.indexOf("</script>"));
    expect(() => new Function(script)).not.toThrow();
    expect(script).not.toMatch(/interface |: number|: string|: BgConfig/);
  });
});
