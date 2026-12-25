import type { Landmark } from "./tracker";

/**
 * Landmarks are normalized in the raw (unmirrored) camera frame. The video and
 * skeleton are displayed mirrored, so x is flipped here, in exactly one place.
 */
export function toCanvas(p: Landmark, w: number, h: number) {
  return { x: (1 - p.x) * w, y: p.y * h };
}
