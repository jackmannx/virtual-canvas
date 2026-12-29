import { expect, it } from "vitest";
import { boardToPx, cameraToBoard, pxToBoard } from "./view";

const HD = { w: 1280, h: 720 };

it("mirrors x and keeps the centre fixed", () => {
  expect(cameraToBoard({ x: 0.5, y: 0.5 }, HD, HD)).toEqual({ x: 0, y: 0 });
  expect(cameraToBoard({ x: 0.25, y: 0.5 }, HD, HD).x).toBeGreaterThan(0);
});

it("does not stretch when the stage shape differs from the camera", () => {
  const stage = { w: 800, h: 800 };
  const o = cameraToBoard({ x: 0.5, y: 0.5 }, HD, stage);
  const dx = cameraToBoard({ x: 0.5 - 100 / HD.w, y: 0.5 }, HD, stage).x - o.x;
  const dy = cameraToBoard({ x: 0.5, y: 0.5 + 100 / HD.h }, HD, stage).y - o.y;
  expect(dx).toBeCloseTo(dy);
});

it("round-trips between pixels and board units", () => {
  const p = boardToPx(pxToBoard({ x: 123, y: 456 }, HD), HD);
  expect(p.x).toBeCloseTo(123); expect(p.y).toBeCloseTo(456);
});
