import { expect, it } from "vitest";
import { PointFilter } from "./smoothing";

const PX = 540; // the bench camera height, so errors read as camera pixels

/** Letter-sized loops at 1.6 per second, as in bench/. */
const loop = (t: number) => ({ x: (60 * t + 28 * Math.cos(10.05 * t)) / PX, y: (34 * Math.sin(10.05 * t)) / PX });

function writingError(f: PointFilter, fps: number) {
  let sum = 0, n = 0;
  for (let i = 0; i < fps * 3; i++) {
    const truth = loop(i / fps), o = f.filter(truth, i / fps);
    if (i > 10) { sum += Math.hypot(o.x - truth.x, o.y - truth.y) * PX; n++; }
  }
  return sum / n;
}

it("passes the first sample through", () => {
  expect(new PointFilter().filter({ x: 0.4, y: 0.2 }, 0)).toEqual({ x: 0.4, y: 0.2 });
});

it.each([30, 60])("stays within 2px of the finger while writing at %i fps", (fps) => {
  expect(writingError(new PointFilter(), fps)).toBeLessThan(2);
  // the previous tuning, kept as the regression this guards against
  expect(writingError(new PointFilter(2, 22, 1), fps)).toBeGreaterThan(5);
});

it("steadies a held fingertip", () => {
  const f = new PointFilter();
  const xs: number[] = [];
  for (let i = 0; i < 60; i++) xs.push(f.filter({ x: (i % 2 ? 1 : -1) / PX, y: 0 }, i / 30).x * PX);
  const tail = xs.slice(20);
  expect(Math.max(...tail) - Math.min(...tail)).toBeLessThan(0.8); // from 2px in
});
