/** One-Euro filter: low lag when moving fast, strong smoothing when slow. */
class LowPass {
  y: number | null = null;
  filter(x: number, alpha: number) {
    this.y = this.y === null ? x : alpha * x + (1 - alpha) * this.y;
    return this.y;
  }
}

export class OneEuro {
  private xf = new LowPass();
  private dxf = new LowPass();
  private last: number | null = null;
  private lastT = 0;
  /**
   * Tuned for NORMALIZED coordinates (0..1, speed in screen-widths/second).
   * The old defaults (beta 0.02) assumed pixels, so the cutoff never rose with
   * speed and fast writing lagged badly. beta 40: ~1.5 widths/s -> ~60 Hz cutoff.
   */
  constructor(public minCutoff = 2, public beta = 40, public dCutoff = 1) {}

  private alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  /** t in seconds */
  filter(x: number, t: number): number {
    if (this.last === null) {
      this.last = x; this.lastT = t;
      return this.xf.filter(x, 1);
    }
    const dt = Math.max(t - this.lastT, 1e-3);
    const dx = (x - this.last) / dt;
    const edx = this.dxf.filter(dx, this.alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    this.last = x; this.lastT = t;
    return this.xf.filter(x, this.alpha(cutoff, dt));
  }
  reset() { this.xf = new LowPass(); this.dxf = new LowPass(); this.last = null; }
}
