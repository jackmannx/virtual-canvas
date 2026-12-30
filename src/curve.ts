import type { Pt } from "./view";

/** Longest gap left between points, in board units: about 4px on a 1000px-high stage. */
const GAP = 0.004;

/**
 * Curve through every sample, with the speed-based pressure of each point.
 *
 * The camera gives 15 to 30 points a second, so quick letters arrive as polygons.
 * Centripetal Catmull-Rom rounds them without the loops and overshoot that the
 * uniform kind makes when samples are unevenly spaced.
 */
export function smoothCurve(p: Pt[], size: number): (Pt & { pressure: number })[] {
  if (!p.length) return [];
  // Faster = thinner. Taken from the samples, before the gaps are filled in.
  let pr = 0.5;
  const pressure = p.map((q, i) => {
    if (i) pr += (1 - Math.min(1, Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) / (size * 4)) - pr) * 0.3;
    return pr;
  });
  const out = [{ ...p[0], pressure: pressure[0] }];
  for (let i = 0; i + 1 < p.length; i++) {
    const b = p[i], c = p[i + 1];
    const a = p[i - 1] ?? { x: 2 * b.x - c.x, y: 2 * b.y - c.y };
    const d = p[i + 2] ?? { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
    const knot = (u: Pt, v: Pt) => Math.max(Math.sqrt(Math.hypot(v.x - u.x, v.y - u.y)), 1e-4);
    const t1 = knot(a, b), t2 = t1 + knot(b, c), t3 = t2 + knot(c, d);
    const n = Math.max(1, Math.ceil(Math.hypot(c.x - b.x, c.y - b.y) / GAP));
    for (let k = 1; k < n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const mix = (u: Pt, v: Pt, from: number, to: number): Pt => {
        const w = (t - from) / (to - from);
        return { x: u.x + (v.x - u.x) * w, y: u.y + (v.y - u.y) * w };
      };
      const ab = mix(a, b, 0, t1), bc = mix(b, c, t1, t2), cd = mix(c, d, t2, t3);
      const q = mix(mix(ab, bc, 0, t2), mix(bc, cd, t1, t3), t1, t2);
      out.push({ ...q, pressure: pressure[i] + ((pressure[i + 1] - pressure[i]) * k) / n });
    }
    out.push({ ...c, pressure: pressure[i + 1] });
  }
  return out;
}
