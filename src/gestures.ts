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

/** Stateful pinch with hysteresis: enter below 0.25, leave above 0.35. */
export class PinchState {
  static ENTER = 0.25;
  static EXIT = 0.35;
  active = false;
  update(h: Hand): boolean {
    const r = pinchRatio(h);
    this.active = this.active ? r < PinchState.EXIT : r < PinchState.ENTER;
    return this.active;
  }
  reset() { this.active = false; }
}

const extended = (h: Hand, tip: number, mcp: number) => dist(h[WRIST], h[tip]) > dist(h[WRIST], h[mcp]) * 1.2;

/** Index + middle up, ring + pinky curled. */
export function isTwoFingers(h: Hand): boolean {
  return extended(h, INDEX_TIP, INDEX_MCP) && extended(h, MIDDLE_TIP, MIDDLE_MCP)
    && !extended(h, RING_TIP, 13) && !extended(h, PINKY_TIP, 17);
}

/** All four fingers extended. */
export function isOpenPalm(h: Hand): boolean {
  return extended(h, INDEX_TIP, INDEX_MCP) && extended(h, MIDDLE_TIP, MIDDLE_MCP)
    && extended(h, RING_TIP, 13) && extended(h, PINKY_TIP, 17);
}

/** Naive wave: wrist moved a lot horizontally recently. */
export class WaveDetector {
  private xs: number[] = [];
  update(h: Hand): boolean {
    this.xs.push(h[WRIST].x);
    if (this.xs.length > 15) this.xs.shift();
    return Math.max(...this.xs) - Math.min(...this.xs) > 0.2;
  }
  reset() { this.xs = []; }
}
