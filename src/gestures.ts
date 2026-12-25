import type { Hand, Landmark } from "./tracker";

export const WRIST = 0, THUMB_TIP = 4, INDEX_MCP = 5, INDEX_TIP = 8, MIDDLE_MCP = 9,
  MIDDLE_TIP = 12, RING_TIP = 16, PINKY_TIP = 20;

export const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);

export const palmSize = (h: Hand) => dist(h[WRIST], h[MIDDLE_MCP]);

/** Thumb-to-index distance relative to palm size; small = pinching. */
export const pinchRatio = (h: Hand) => dist(h[THUMB_TIP], h[INDEX_TIP]) / palmSize(h);

export const PINCH_THRESHOLD = 0.25;

/**
 * Brush point = midpoint of thumb and index tips. The index tip alone swings
 * while the fingers close, which made the pen jump at the start of a stroke.
 */
export function brushPoint(h: Hand): Landmark {
  const a = h[THUMB_TIP], b = h[INDEX_TIP];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

export function isPinching(h: Hand): boolean {
  return pinchRatio(h) < PINCH_THRESHOLD;
}

/** Stateful pinch with hysteresis: enter below 0.25, leave above 0.35. */
export class PinchState {
  static ENTER = 0.35; // easier to start
  static EXIT = 0.5;   // forgiving while writing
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

/**
 * Wave = wrist x reverses direction >= 3 times, each swing >= MIN_SWING, within
 * WINDOW_MS. A single sweep (e.g. moving the hand to the toolbar) never fires.
 * After firing, ignore input for COOLDOWN_MS.
 */
export class WaveDetector {
  static WINDOW_MS = 1200;
  static MIN_SWING = 0.04;
  static REVERSALS = 3;
  static COOLDOWN_MS = 1500;
  private samples: { x: number; t: number }[] = [];
  private coolUntil = 0;

  update(h: Hand, now: number): boolean {
    if (now < this.coolUntil) return false;
    this.samples.push({ x: h[WRIST].x, t: now });
    while (this.samples.length && now - this.samples[0].t > WaveDetector.WINDOW_MS) this.samples.shift();

    let reversals = 0, dir = 0, extremum = this.samples[0].x;
    for (const { x } of this.samples) {
      if (dir >= 0 && x - extremum < -WaveDetector.MIN_SWING) { if (dir !== 0) reversals++; dir = -1; extremum = x; }
      else if (dir <= 0 && x - extremum > WaveDetector.MIN_SWING) { if (dir !== 0) reversals++; dir = 1; extremum = x; }
      else if ((dir === 1 && x > extremum) || (dir === -1 && x < extremum)) extremum = x;
    }
    if (reversals >= WaveDetector.REVERSALS) {
      this.coolUntil = now + WaveDetector.COOLDOWN_MS;
      this.samples = [];
      return true;
    }
    return false;
  }
  reset() { this.samples = []; }
}
