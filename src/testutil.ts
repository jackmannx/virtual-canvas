import type { Hand } from "./tracker";

/** Build a synthetic hand: wrist at (0.5,0.8), palm size 0.2, thumb/index tips set by caller. */
export function makeHand(opts: { pinchGap?: number } = {}): Hand {
  const hand: Hand = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  hand[0] = { x: 0.5, y: 0.8, z: 0 };
  hand[9] = { x: 0.5, y: 0.6, z: 0 }; // palm size 0.2
  const gap = opts.pinchGap ?? 0.2;
  hand[4] = { x: 0.5, y: 0.4, z: 0 };
  hand[8] = { x: 0.5 + gap, y: 0.4, z: 0 };
  return hand;
}
