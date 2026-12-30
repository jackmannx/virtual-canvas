import { expect, test } from "vitest";
import { smoothCurve } from "./curve";

const circle = (n: number) => Array.from({ length: n + 1 }, (_, i) => ({ x: 0.1 * Math.cos((2 * Math.PI * i) / n), y: 0.1 * Math.sin((2 * Math.PI * i) / n) }));

test("rounds a sparsely sampled circle", () => {
  const off = (ps: { x: number; y: number }[]) => Math.max(...ps.map((p) => Math.abs(Math.hypot(p.x, p.y) - 0.1)));
  const chord = 0.1 * (1 - Math.cos(Math.PI / 8)); // how far a straight-sided version cuts in
  const inner = smoothCurve(circle(8), 0.012).filter((p) => p.x < 0.06); // the open ends have no neighbour to curve towards
  expect(off(inner)).toBeLessThan(chord / 4);
});

test("passes through every sample", () => {
  const pts = [{ x: 0, y: 0 }, { x: 0.1, y: 0.02 }, { x: 0.11, y: 0.1 }, { x: 0.3, y: 0 }];
  const out = smoothCurve(pts, 0.012);
  for (const p of pts) expect(out.some((q) => q.x === p.x && q.y === p.y)).toBe(true);
});

test("survives dots, repeats and nothing", () => {
  expect(smoothCurve([], 0.01)).toEqual([]);
  expect(smoothCurve([{ x: 1, y: 1 }], 0.01)).toHaveLength(1);
  for (const q of smoothCurve([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0.1, y: 0 }], 0.01)) expect(Number.isFinite(q.x + q.y + q.pressure)).toBe(true);
});
