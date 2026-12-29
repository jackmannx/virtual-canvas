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
