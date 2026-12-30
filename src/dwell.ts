/**
 * Pure dwell timer: pick a target after the pointer rests on it for `ms`.
 * It fires once per visit, so resting on a toggle does not flip it back and forth.
 * Pass `repeat` for actions worth repeating, such as undo.
 */
export class Dwell {
  private target: string | null = null;
  private start = 0;
  private done = false;
  constructor(public ms = 600) {}

  update(target: string | null, now: number, repeat = false): { progress: number; picked: boolean } {
    if (target !== this.target) {
      this.target = target;
      this.start = now;
      this.done = false;
    }
    if (target === null || this.done) return { progress: 0, picked: false };
    const progress = Math.min((now - this.start) / this.ms, 1);
    if (progress < 1) return { progress, picked: false };
    if (repeat) this.start = now; else this.done = true;
    return { progress: 1, picked: true };
  }
}

/**
 * Notices when a moving point comes to rest, ignoring the tremor of a held-up hand.
 * `from` is how many samples came before the rest, so the wobble can be cut off.
 */
export class Rest {
  private at: { x: number; y: number } | null = null;
  private since = 0;
  from = 0;
  constructor(public ms = 600, public radius = 0.014) {}

  update(p: { x: number; y: number }, samples: number, now: number): boolean {
    if (!this.at || Math.hypot(p.x - this.at.x, p.y - this.at.y) > this.radius) {
      this.at = p; this.since = now; this.from = samples;
    }
    return now - this.since >= this.ms;
  }
}
