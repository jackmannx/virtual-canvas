import type { Hand, Landmark, TrackedHand } from "./tracker";
import type { Pt } from "./view";

export const WRIST = 0, THUMB_TIP = 4, INDEX_MCP = 5, INDEX_TIP = 8, MIDDLE_MCP = 9,
  MIDDLE_TIP = 12, RING_MCP = 13, RING_TIP = 16, PINKY_MCP = 17, PINKY_TIP = 20;

export const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y);
const dist3 = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * On-screen hand size. Tilting the hand towards the camera foreshortens its length
 * but not its width, so take whichever is less squashed.
 */
export const palmSize = (h: Hand) => Math.max(dist(h[WRIST], h[MIDDLE_MCP]), 1.25 * dist(h[INDEX_MCP], h[PINKY_MCP]));

/** Thumb-to-index distance relative to palm size; small = pinching. */
export const pinchRatio = (h: Hand) => dist(h[THUMB_TIP], h[INDEX_TIP]) / palmSize(h);

/**
 * Brush point = midpoint of thumb and index tips. The index tip alone swings
 * while the fingers close, which made the pen jump at the start of a stroke.
 */
export function brushPoint(h: Hand): Landmark {
  const a = h[THUMB_TIP], b = h[INDEX_TIP];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
}

/** How far a fingertip reaches past its knuckle. In 3D, so it survives any hand rotation. */
const reach = (w: Hand, tip: number, mcp: number) => dist3(w[WRIST], w[tip]) / dist3(w[WRIST], w[mcp]);
const EXTENDED = 1.35;
/** In a fist the index tip folds back to the knuckle; in a pinch it stays out in front. */
const FOLDED = 1.0;

export type Pose = "pinch" | "point" | "palm" | "rest";

/** Single-frame pose. `pinching` is the current state, which gives the pinch its hysteresis. */
export function classify({ hand, world }: TrackedHand, pinching: boolean): Pose {
  const index = reach(world, INDEX_TIP, INDEX_MCP);
  const middle = reach(world, MIDDLE_TIP, MIDDLE_MCP) > EXTENDED;
  const ring = reach(world, RING_TIP, RING_MCP) > EXTENDED;
  const pinky = reach(world, PINKY_TIP, PINKY_MCP) > EXTENDED;

  if (index > FOLDED && pinchRatio(hand) < (pinching ? PINCH_EXIT : PINCH_ENTER)) return "pinch";
  if (index > EXTENDED && middle && ring && pinky) return "palm";
  if (index > EXTENDED && middle && !ring && !pinky) return "point";
  return "rest";
}
export const PINCH_ENTER = 0.35;
export const PINCH_EXIT = 0.5;

/**
 * Debounced pose. One bad frame from the model must not split a letter or drop a
 * menu hover, so a new pose has to persist before it replaces the current one.
 * Pinch starts at once (waiting would eat the start of each stroke).
 */
export class PoseTracker {
  static HOLD_MS = 70;
  pose: Pose = "rest";
  private pendingSince: number | null = null;
  private pending: Pose = "rest";

  update(h: TrackedHand, now: number): Pose {
    const seen = classify(h, this.pose === "pinch");
    if (seen === this.pose) { this.pendingSince = null; return this.pose; }
    if (this.pendingSince === null || seen !== this.pending) {
      // Leaving a pinch via another pose is still the same release: keep its start time.
      if (this.pendingSince === null || this.pose !== "pinch") this.pendingSince = now;
      this.pending = seen;
    }
    if (seen === "pinch" || now - this.pendingSince >= PoseTracker.HOLD_MS) {
      this.pose = seen;
      this.pendingSince = null;
    }
    return this.pose;
  }
  /** A different pose is showing but has not lasted long enough to count. */
  get releasing() { return this.pendingSince !== null; }
  reset() { this.pose = "rest"; this.pendingSince = null; }
}

/**
 * Wave = the hand reverses direction >= 3 times within WINDOW_MS, each swing at
 * least MIN_SWING palms wide, so it works at any distance from the camera.
 * A single sweep (e.g. moving to the toolbar) never fires.
 */
export class WaveDetector {
  static WINDOW_MS = 1200;
  static MIN_SWING = 0.45;
  static REVERSALS = 3;
  static COOLDOWN_MS = 1500;
  private samples: { x: number; t: number }[] = [];
  private coolUntil = 0;

  update(h: Hand, now: number): boolean {
    if (now < this.coolUntil) return false;
    this.samples.push({ x: h[MIDDLE_MCP].x, t: now });
    while (now - this.samples[0].t > WaveDetector.WINDOW_MS) this.samples.shift();

    const swing = WaveDetector.MIN_SWING * palmSize(h);
    let reversals = 0, dir = 0, extremum = this.samples[0].x;
    for (const { x } of this.samples) {
      if (dir >= 0 && x - extremum < -swing) { if (dir !== 0) reversals++; dir = -1; extremum = x; }
      else if (dir <= 0 && x - extremum > swing) { if (dir !== 0) reversals++; dir = 1; extremum = x; }
      else if ((dir === 1 && x > extremum) || (dir === -1 && x < extremum)) extremum = x;
    }
    if (reversals < WaveDetector.REVERSALS) return false;
    this.coolUntil = now + WaveDetector.COOLDOWN_MS;
    this.samples = [];
    return true;
  }
  reset() { this.samples = []; }
}

/** The point the user is steering with in each pose. */
export const pointer = (h: Hand, pose: Pose): Pt => (pose === "point" ? h[INDEX_TIP] : brushPoint(h));
