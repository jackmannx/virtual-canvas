import { describe, expect, it } from "vitest";
import { brushPoint, classify, pinchRatio, PoseTracker, WaveDetector } from "./gestures";
import { makeHand } from "./testutil";
import { isotropic } from "./tracker";

const index = { index: true };
const all = { index: true, middle: true, ring: true, pinky: true };
const pinched = makeHand({ fingers: index, pinchGap: 0.01 });
const open = makeHand({ fingers: index, pinchGap: 0.2 });

describe("classify", () => {
  it.each([0, 0.8, 1.6, 3.1])("recognizes each pose with the hand turned %f rad", (angle) => {
    expect(classify(makeHand({ angle, fingers: index, pinchGap: 0.01 }), false)).toBe("pinch");
    expect(classify(makeHand({ angle, fingers: { index: true, middle: true } }), false)).toBe("point");
    expect(classify(makeHand({ angle, fingers: all }), false)).toBe("palm");
    expect(classify(makeHand({ angle, fingers: index }), false)).toBe("rest");
  });
  it("does not draw with a fist, even though thumb and index are close", () => {
    const fist = makeHand({ pinchGap: 0.03 });
    expect(pinchRatio(fist.hand)).toBeLessThan(0.35);
    expect(classify(fist, false)).toBe("rest");
  });
  it("measures pinch the same at any rotation of a 16:9 frame", () => {
    const at = (angle: number) => {
      const h = makeHand({ angle, fingers: index, pinchGap: 0.08 }).hand;
      const camera = h.map((p) => ({ x: p.x / (16 / 9), y: p.y, z: p.z }));
      return pinchRatio(isotropic(camera, 16 / 9));
    };
    expect(at(Math.PI / 2)).toBeCloseTo(at(0));
  });
});

describe("PoseTracker", () => {
  it("starts a pinch immediately", () => {
    expect(new PoseTracker().update(pinched, 0)).toBe("pinch");
  });
  it("keeps the stroke through one bad frame", () => {
    const t = new PoseTracker();
    t.update(pinched, 0);
    expect(t.update(open, 33)).toBe("pinch");
    expect(t.update(pinched, 66)).toBe("pinch");
    expect(t.pendingSince).toBeNull();
  });
  it("releases when the fingers stay open, and reports when that began", () => {
    const t = new PoseTracker();
    t.update(pinched, 0);
    t.update(open, 33);
    expect(t.pendingSince).toBe(33);
    t.update(open, 66);
    expect(t.update(open, 110)).toBe("rest");
  });
  it("does not flicker when the ratio hovers around the threshold", () => {
    const t = new PoseTracker();
    const seq = [0.05, 0.08, 0.07, 0.09, 0.08].map((g, i) => t.update(makeHand({ fingers: index, pinchGap: g }), i * 100));
    expect(seq).toEqual(Array(5).fill("pinch"));
  });
});

describe("wave", () => {
  const palmAt = (x: number) => makeHand({ x, fingers: all }).hand;
  const wave = [0.4, 0.5, 0.6, 0.5, 0.4, 0.5, 0.6, 0.5, 0.4, 0.5, 0.6];
  it("does not trigger on a single sweep across the screen", () => {
    const w = new WaveDetector();
    let fired = false;
    for (let i = 0; i <= 15; i++) fired ||= w.update(palmAt(0.2 + i * 0.04), i * 33);
    expect(fired).toBe(false);
  });
  it("triggers once on a real back-and-forth wave, then cools down", () => {
    const w = new WaveDetector();
    let count = 0;
    wave.concat(wave).forEach((x, i) => { if (w.update(palmAt(x), i * 60)) count++; });
    expect(count).toBe(1);
  });
  it("ignores small tremble of a held palm", () => {
    const w = new WaveDetector();
    let fired = false;
    for (let i = 0; i < 40; i++) fired ||= w.update(palmAt(0.5 + (i % 2) * 0.03), i * 33);
    expect(fired).toBe(false);
  });
});

it("brush point is the thumb/index midpoint", () => {
  const { hand } = makeHand({ pinchGap: 0.1 });
  expect(brushPoint(hand).x).toBeCloseTo((hand[4].x + hand[8].x) / 2);
});
