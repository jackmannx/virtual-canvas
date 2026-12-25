import type { Hand } from "./tracker";

const BONES = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17],
];

export function drawSkeleton(ctx: CanvasRenderingContext2D, hand: Hand) {
  const { width: w, height: h } = ctx.canvas;
  ctx.strokeStyle = "#4ade80";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [a, b] of BONES) {
    ctx.moveTo(hand[a].x * w, hand[a].y * h);
    ctx.lineTo(hand[b].x * w, hand[b].y * h);
  }
  ctx.stroke();
  ctx.fillStyle = "#facc15";
  for (const p of hand) ctx.fillRect(p.x * w - 3, p.y * h - 3, 6, 6);
}
