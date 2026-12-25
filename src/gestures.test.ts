import { describe, expect, it } from "vitest";
import { isPinching, pinchRatio } from "./gestures";
import { makeHand } from "./testutil";

describe("pinch", () => {
  it("is a pinch when thumb and index touch", () => {
    expect(isPinching(makeHand({ pinchGap: 0.01 }))).toBe(true);
  });
  it("is not a pinch with open fingers", () => {
    expect(isPinching(makeHand({ pinchGap: 0.2 }))).toBe(false);
  });
  it("normalizes by palm size", () => {
    expect(pinchRatio(makeHand({ pinchGap: 0.1 }))).toBeCloseTo(0.5);
  });
});
