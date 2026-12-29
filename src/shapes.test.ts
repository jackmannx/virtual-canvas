import { expect, it } from "vitest";
import { recognizeShape } from "./shapes";
import type { Pt } from "./view";

/** Trace a polygon like an unsteady hand: wobble, and an end that misses the start. */
function trace(k: Pt[], closed = true, wobble = 0.006): Pt[] {
  const out: Pt[] = [];
  const n = closed ? k.length : k.length - 1;
  for (let i = 0; i < n; i++) {
    const a = k[i], b = k[(i + 1) % k.length];
    for (let j = 0; j < 20; j++) {
      const t = j / 20, s = out.length;
      out.push({ x: a.x + (b.x - a.x) * t + wobble * Math.sin(s * 1.3), y: a.y + (b.y - a.y) * t + wobble * Math.cos(s * 1.7) });
    }
  }
  return out;
}
const ring = (rx: number, ry: number) => trace(Array.from({ length: 12 }, (_, i) => ({ x: rx * Math.cos(i * Math.PI / 6), y: ry * Math.sin(i * Math.PI / 6) })));

it("recognizes rough shapes", () => {
  expect(recognizeShape(trace([{ x: 0, y: 0 }, { x: 0.4, y: 0.02 }], false))?.name).toBe("line");
  expect(recognizeShape(ring(0.2, 0.2))?.name).toBe("circle");
  expect(recognizeShape(ring(0.3, 0.15))?.name).toBe("ellipse");
  expect(recognizeShape(trace([{ x: 0, y: 0 }, { x: 0.4, y: 0.02 }, { x: 0.41, y: 0.25 }, { x: 0.01, y: 0.24 }]))?.name).toBe("rectangle");
  expect(recognizeShape(trace([{ x: 0.2, y: 0 }, { x: 0.4, y: 0.3 }, { x: 0, y: 0.31 }]))?.name).toBe("triangle");
});
it("finds the corners even when the stroke starts mid-edge", () => {
  const r = trace([{ x: 0, y: 0 }, { x: 0.4, y: 0 }, { x: 0.4, y: 0.25 }, { x: 0, y: 0.25 }]);
  expect(recognizeShape([...r.slice(10), ...r.slice(0, 10)])?.name).toBe("rectangle");
});
it("straightens a nearly level line", () => {
  const s = recognizeShape(trace([{ x: 0, y: 0 }, { x: 0.4, y: 0.02 }], false))!;
  expect(s.points[0].y).toBe(s.points[1].y);
});
it("leaves writing and scribbles alone", () => {
  const wave = Array.from({ length: 80 }, (_, i) => ({ x: i * 0.006, y: 0.06 * Math.sin(i * 0.4) }));
  expect(recognizeShape(wave)).toBeNull();
  expect(recognizeShape([{ x: 0, y: 0 }, { x: 0.01, y: 0 }])).toBeNull();
});
