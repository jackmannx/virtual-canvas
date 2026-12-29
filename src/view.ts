export type Pt = { x: number; y: number };
export type Size = { w: number; h: number };

/**
 * Board space: origin at the centre of the stage, 1 unit = stage height on BOTH
 * axes. Drawings keep their proportions on resize, and distances and speeds mean
 * the same thing in every direction.
 */
export const pxToBoard = (p: Pt, s: Size): Pt => ({ x: (p.x - s.w / 2) / s.h, y: p.y / s.h - 0.5 });
export const boardToPx = (p: Pt, s: Size): Pt => ({ x: p.x * s.h + s.w / 2, y: (p.y + 0.5) * s.h });

/**
 * Camera-normalized (0..1, unmirrored) to board space. Mirrors x, here and nowhere
 * else, and matches CSS `object-fit: cover` so ink lands exactly on the finger.
 */
export function cameraToBoard(p: Pt, video: Size, stage: Size): Pt {
  const k = Math.max(stage.w / video.w, stage.h / video.h);
  return { x: ((0.5 - p.x) * video.w * k) / stage.h, y: ((p.y - 0.5) * video.h * k) / stage.h };
}
