import type { Pt } from "./view";

export type Shape = { name: "line" | "circle" | "ellipse" | "rectangle" | "triangle"; points: Pt[]; closed: boolean };

const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const length = (p: Pt[]) => p.slice(1).reduce((s, q, i) => s + d(p[i], q), 0);

/** Distance from p to the segment a-b. */
function offSegment(p: Pt, a: Pt, b: Pt) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0;
  return d(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}

/** Ramer-Douglas-Peucker: keep only the points that matter. */
export function simplify(p: Pt[], eps: number): Pt[] {
  if (p.length < 3) return p;
  let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const o = offSegment(p[i], p[0], p[p.length - 1]);
    if (o > far) { far = o; at = i; }
  }
  if (far <= eps) return [p[0], p[p.length - 1]];
  return [...simplify(p.slice(0, at + 1), eps).slice(0, -1), ...simplify(p.slice(at), eps)];
}

/** Corners of a closed stroke. Starts from the point furthest from the centre, which is always a corner. */
function corners(p: Pt[], c: Pt, size: number): Pt[] {
  let s = 0;
  p.forEach((q, i) => { if (d(q, c) > d(p[s], c)) s = i; });
  const ring = [...p.slice(s), ...p.slice(0, s), p[s]];
  const out = simplify(ring, size * 0.09).slice(0, -1);
  return out.filter((q, i) => d(q, out[(i + 1) % out.length]) > size * 0.15);
}

/** Turn a rough stroke into the clean shape it looks like, or null to leave it as drawn. */
export function recognizeShape(p: Pt[]): Shape | null {
  if (p.length < 2) return null;
  const xs = p.map((q) => q.x), ys = p.map((q) => q.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = x1 - x0, h = y1 - y0, size = Math.hypot(w, h), len = length(p);
  if (size < 0.04) return null;

  const a = p[0], b = p[p.length - 1], chord = d(a, b);
  if (chord > 0.9 * len && Math.max(...p.map((q) => offSegment(q, a, b))) < 0.08 * chord) {
    // Nearly level or upright lines were meant to be exactly that.
    const flat = Math.abs(b.y - a.y) < 0.09 * chord, up = Math.abs(b.x - a.x) < 0.09 * chord;
    const my = (a.y + b.y) / 2, mx = (a.x + b.x) / 2;
    const points = flat ? [{ x: a.x, y: my }, { x: b.x, y: my }] : up ? [{ x: mx, y: a.y }, { x: mx, y: b.y }] : [a, b];
    return { name: "line", points, closed: false };
  }
  if (chord > 0.2 * len || Math.min(w, h) < 0.15 * size) return null;

  const c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  const residual = p.reduce((s, q) => s + Math.abs(Math.hypot((q.x - c.x) / (w / 2), (q.y - c.y) / (h / 2)) - 1), 0) / p.length;
  if (residual < 0.085) {
    const round = Math.abs(w - h) < 0.2 * Math.max(w, h);
    const rx = round ? (w + h) / 4 : w / 2, ry = round ? rx : h / 2;
    const points = Array.from({ length: 72 }, (_, i) => {
      const t = (i / 72) * 2 * Math.PI;
      return { x: c.x + rx * Math.cos(t), y: c.y + ry * Math.sin(t) };
    });
    return { name: round ? "circle" : "ellipse", points, closed: true };
  }

  const k = corners(p, c, size);
  if (k.length === 3) return { name: "triangle", points: k, closed: true };
  if (k.length === 4) {
    const tilt = (u: Pt, v: Pt) => { const t = Math.abs(Math.atan2(v.y - u.y, v.x - u.x)) % (Math.PI / 2); return Math.min(t, Math.PI / 2 - t); };
    const upright = k.every((q, i) => tilt(q, k[(i + 1) % 4]) < 0.26);
    const box = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    return { name: "rectangle", points: upright ? box : k, closed: true };
  }
  return null;
}
