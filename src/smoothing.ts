import type { Pt } from "./view";

const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));

/**
 * 2D One-Euro filter: heavy smoothing when still, almost none when moving.
 *
 * x and y share one cutoff driven by overall speed. Filtering the axes separately
 * lags whichever axis is momentarily slow, which squashes round letters.
 *
 * Units are board heights (see view.ts). Values come from bench/: with beta 22 the
 * filter itself added ~7px of error while writing, against 0.65px from the model.
 */
export class PointFilter {
  private raw: Pt | null = null;
  private out: Pt = { x: 0, y: 0 };
  private v: Pt = { x: 0, y: 0 };
  private t = 0;
  constructor(public minCutoff = 1, public beta = 120, public dCutoff = 1) {}

  /** t in seconds */
  filter(p: Pt, t: number): Pt {
    if (!this.raw) {
      this.raw = p; this.out = p; this.t = t;
      return p;
    }
    const dt = Math.max(t - this.t, 1e-3);
    const ad = alpha(this.dCutoff, dt);
    this.v = {
      x: this.v.x + ad * ((p.x - this.raw.x) / dt - this.v.x),
      y: this.v.y + ad * ((p.y - this.raw.y) / dt - this.v.y),
    };
    const a = alpha(this.minCutoff + this.beta * Math.hypot(this.v.x, this.v.y), dt);
    this.out = { x: this.out.x + a * (p.x - this.out.x), y: this.out.y + a * (p.y - this.out.y) };
    this.raw = p; this.t = t;
    return this.out;
  }
  reset() { this.raw = null; this.v = { x: 0, y: 0 }; }
}
