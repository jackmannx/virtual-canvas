import { expect, it } from "vitest";
import { inkBounds } from "./ocr";

function px(w: number, h: number, pts: [number, number][]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (const [x, y] of pts) d[(y * w + x) * 4 + 3] = 255;
  return d;
}

it("returns null for an empty canvas", () => {
  expect(inkBounds(new Uint8ClampedArray(10 * 10 * 4), 10, 10)).toBeNull();
});

it("finds the tight bounding box of drawn pixels", () => {
  expect(inkBounds(px(20, 20, [[3, 4], [10, 12]]), 20, 20)).toEqual({ x: 3, y: 4, w: 8, h: 9 });
});
