import type { Hand, Landmark } from "./tracker";

export const WRIST = 0, THUMB_TIP = 4, INDEX_MCP = 5, INDEX_TIP = 8, MIDDLE_MCP = 9,
  MIDDLE_TIP = 12, RING_TIP = 16, PINKY_TIP = 20;

export const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);

export const palmSize = (h: Hand) => dist(h[WRIST], h[MIDDLE_MCP]);

/** Thumb-to-index distance relative to palm size; small = pinching. */
export const pinchRatio = (h: Hand) => dist(h[THUMB_TIP], h[INDEX_TIP]) / palmSize(h);

export const PINCH_THRESHOLD = 0.25;

export function isPinching(h: Hand): boolean {
  return pinchRatio(h) < PINCH_THRESHOLD;
}
