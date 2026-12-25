import { expect, it } from "vitest";
import { toCanvas } from "./coords";

it("flips x so strokes match the mirrored video", () => {
  expect(toCanvas({ x: 0.1, y: 0.25, z: 0 }, 1000, 500)).toEqual({ x: 900, y: 125 });
});
