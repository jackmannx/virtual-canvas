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

import { PinchState } from "./gestures";

describe("pinch hysteresis", () => {
  it("does not flicker when the ratio hovers around the threshold", () => {
    const st = new PinchState();
    // gap 0.045 -> ratio 0.225 (inside), 0.055 -> 0.275 (between enter/exit)
    const seq = [0.045, 0.055, 0.05, 0.06, 0.055].map((g) => st.update(makeHand({ pinchGap: g })));
    expect(seq).toEqual([true, true, true, true, true]);
  });
  it("releases once clearly open", () => {
    const st = new PinchState();
    st.update(makeHand({ pinchGap: 0.01 }));
    expect(st.update(makeHand({ pinchGap: 0.1 }))).toBe(false);
  });
});
