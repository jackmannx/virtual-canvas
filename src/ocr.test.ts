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

import { ocrScale } from "./ocr";

it("normalizes drawing height toward ~160px, within sane limits", () => {
  expect(ocrScale(160)).toBe(1);
  expect(ocrScale(480)).toBeCloseTo(1 / 3);
  expect(ocrScale(20)).toBe(3);
  expect(ocrScale(5000)).toBe(0.25);
});
