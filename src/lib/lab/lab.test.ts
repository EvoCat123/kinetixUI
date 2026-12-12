import { describe, expect, it } from "vitest";
import { commit, redo, startHistory, undo } from "@/lib/lab/history";
import { harmonies, mixColors, mixSteps } from "@/lib/lab/mix";
import { KIND_SPECS, SHAPE_LIBRARY, makeShape, parseScene, replaceColor, roundedPolygon, sceneColors, shapePath, type ShapeKind } from "@/lib/lab/scene";
import { LAB_TEMPLATES } from "@/lib/lab/templates";

describe("shapes", () => {
  it("draws every kind as a path with only finite numbers", () => {
    for (const kind of Object.keys(KIND_SPECS) as ShapeKind[]) {
      const d = shapePath(makeShape(kind));
      expect(d, kind).toMatch(/^M/);
      expect(d, kind).not.toMatch(/NaN|Infinity/);
    }
  });

  it("offers over 40 shapes, each a known kind with a unique id", () => {
    expect(SHAPE_LIBRARY.length).toBeGreaterThanOrEqual(40);
    expect(new Set(SHAPE_LIBRARY.map((s) => s.id)).size).toBe(SHAPE_LIBRARY.length);
    for (const s of SHAPE_LIBRARY) expect(KIND_SPECS[s.kind]).toBeDefined();
  });

  it("rounds polygon corners only when asked", () => {
    const square: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    expect(roundedPolygon(square, 0)).not.toContain("Q");
    expect(roundedPolygon(square, 3)).toContain("Q");
  });
});

describe("templates", () => {
  it("has at least 30, with unique ids, each building a valid scene with fresh ids", () => {
    expect(LAB_TEMPLATES.length).toBeGreaterThanOrEqual(30);
    expect(new Set(LAB_TEMPLATES.map((t) => t.id)).size).toBe(LAB_TEMPLATES.length);
    for (const t of LAB_TEMPLATES) {
      const a = t.build();
      const b = t.build();
      expect(parseScene(JSON.parse(JSON.stringify(a))), t.id).not.toBeNull();
      if (a.shapes.length) expect(a.shapes[0].id).not.toBe(b.shapes[0].id);
    }
  });
});

describe("colours", () => {
  it("mixes from A to B", () => {
    expect(mixColors("#ff0000", "#0000ff", 0)).toBe("#ff0000");
    expect(mixColors("#ff0000", "#0000ff", 1)).toBe("#0000ff");
    expect(mixColors("#000000", "#ffffff", 0.5, "rgb")).toBe("#808080");
    expect(mixSteps("#000000", "#ffffff", 5)).toHaveLength(5);
  });

  it("finds the complement half way round the wheel", () => {
    expect(harmonies("#ff0000").find((h) => h.id === "complementary")?.colors[1]).toBe("#00ffff");
  });

  it("swaps a colour everywhere in a scene", () => {
    const scene = LAB_TEMPLATES.find((t) => t.id === "shapes-sampler")!.build();
    const first = sceneColors(scene)[0];
    const next = replaceColor(scene, first, "#123456");
    expect(sceneColors(next)).toContain("#123456");
    expect(sceneColors(next)).not.toContain(first);
  });
});

describe("history", () => {
  it("undoes and redoes, and folds one drag into one step", () => {
    let h = startHistory(0);
    h = commit(h, 1, "drag", 1000);
    h = commit(h, 2, "drag", 1100);
    h = commit(h, 3, "drag", 1200);
    expect(h.past).toEqual([0]);
    h = commit(h, 4, null, 1300);
    expect(undo(h).present).toBe(3);
    expect(undo(undo(h)).present).toBe(0);
    expect(redo(undo(h)).present).toBe(4);
  });
});
