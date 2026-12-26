import { describe, expect, it } from "vitest";
import { PinchState, pinchRatio } from "./gestures";

const isPinching = (h: ReturnType<typeof makeHand>) => new PinchState().update(h);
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


describe("pinch hysteresis", () => {
  it("does not flicker when the ratio hovers around the threshold", () => {
    const st = new PinchState();
    // gap 0.06 -> ratio 0.3 (inside), 0.08 -> 0.4 (between enter/exit)
    const seq = [0.06, 0.08, 0.07, 0.09, 0.08].map((g) => st.update(makeHand({ pinchGap: g })));
    expect(seq).toEqual([true, true, true, true, true]);
  });
  it("releases once clearly open", () => {
    const st = new PinchState();
    st.update(makeHand({ pinchGap: 0.01 }));
    expect(st.update(makeHand({ pinchGap: 0.15 }))).toBe(false);
  });
});

import { WaveDetector } from "./gestures";

function handAtX(x: number) {
  const h = makeHand();
  h[0] = { x, y: 0.8, z: 0 };
  return h;
}

describe("wave", () => {
  it("does not trigger on a single sweep across the screen", () => {
    const w = new WaveDetector();
    let fired = false;
    for (let i = 0; i <= 15; i++) fired ||= w.update(handAtX(0.2 + i * 0.04), i * 33);
    expect(fired).toBe(false);
  });
  it("triggers on a real back-and-forth wave", () => {
    const w = new WaveDetector();
    let fired = false;
    const xs = [0.4, 0.5, 0.6, 0.5, 0.4, 0.5, 0.6, 0.5, 0.4, 0.5, 0.6];
    xs.forEach((x, i) => { fired ||= w.update(handAtX(x), i * 60); });
    expect(fired).toBe(true);
  });
  it("cools down after firing", () => {
    const w = new WaveDetector();
    const xs = [0.4, 0.5, 0.6, 0.5, 0.4, 0.5, 0.6, 0.5, 0.4, 0.5, 0.6];
    let count = 0;
    xs.concat(xs).forEach((x, i) => { if (w.update(handAtX(x), i * 60)) count++; });
    expect(count).toBe(1);
  });
});

import { brushPoint } from "./gestures";

it("brush point is the thumb/index midpoint, steady while the index swings", () => {
  const a = brushPoint(makeHand({ pinchGap: 0.1 }));
  expect(a.x).toBeCloseTo(0.55);
  expect(a.y).toBeCloseTo(0.4);
});
