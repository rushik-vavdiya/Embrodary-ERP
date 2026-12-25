import { describe, expect, it } from "vitest";
import * as ops from "../src/studio/ops.js";

const square = () => ops.newObject([{ closed: true, nodes: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }] }], { type: "tatami" }, { hex: "#000000" }, "Square");
const box = (list) => { const b = ops.boundsOf(list); return [b.x0, b.y0, b.x1, b.y1].map((v) => Math.round(v * 100) / 100 + 0); };

describe("studio editing", () => {
  it("duplicates with a new id and an offset", () => {
    const a = square(), r = ops.duplicate([a], [a.id]);
    expect(r.objects).toHaveLength(2);
    expect(r.ids[0]).not.toBe(a.id);
    expect(box([r.objects[1]])).toEqual([5, 5, 15, 15]);
  });
  it("moves and rotates, and leaves locked objects alone", () => {
    const a = square(), moved = ops.transform([a], [a.id], ops.translation(20, 0));
    expect(box(moved)).toEqual([20, 0, 30, 10]);
    expect(box(ops.transform(moved, [a.id], ops.rotation(Math.PI / 2, 25, 5)))).toEqual([20, 0, 30, 10]);
    const locked = { ...a, locked: true };
    expect(box(ops.transform([locked], [a.id], ops.translation(20, 0)))).toEqual([0, 0, 10, 10]);
    expect(ops.remove([locked], [a.id])).toHaveLength(1);
  });
  it("finds the object under the pointer", () => {
    const a = square();
    expect(ops.hitTest([a], [5, 5], 1)?.id).toBe(a.id);
    expect(ops.hitTest([a], [50, 50], 1)).toBeFalsy();
  });
});
