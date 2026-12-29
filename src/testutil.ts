import type { Hand, TrackedHand } from "./tracker";

type Fingers = { index?: boolean; middle?: boolean; ring?: boolean; pinky?: boolean };

/**
 * Synthetic hand: wrist (0.5,0.8), palm size 0.2, fingers curled unless listed.
 * Curled/extended reaches match what the real model reports in bench/ (~0.85 / ~1.75).
 */
export function makeHand(o: { pinchGap?: number; x?: number; angle?: number; fingers?: Fingers } = {}): TrackedHand {
  const hand: Hand = Array.from({ length: 21 }, () => ({ x: 0, y: -0.1, z: 0 }));
  hand[0] = { x: 0, y: 0, z: 0 };
  const xs = { index: -0.05, middle: 0, ring: 0.04, pinky: 0.08 };
  (["index", "middle", "ring", "pinky"] as const).forEach((f, i) => {
    const k = o.fingers?.[f] ? 1.75 : 0.85;
    hand[5 + i * 4] = { x: xs[f], y: -0.2, z: 0 };
    hand[8 + i * 4] = { x: xs[f] * k, y: -0.2 * k, z: 0 };
  });
  hand[9] = { x: 0, y: -0.2, z: 0 };
  hand[4] = { x: hand[8].x - (o.pinchGap ?? 0.2), y: hand[8].y, z: 0 };
  const c = Math.cos(o.angle ?? 0), s = Math.sin(o.angle ?? 0);
  const placed = hand.map((p) => ({ x: (o.x ?? 0.5) + p.x * c - p.y * s, y: 0.8 + p.x * s + p.y * c, z: p.z }));
  return { hand: placed, world: placed, image: placed };
}
