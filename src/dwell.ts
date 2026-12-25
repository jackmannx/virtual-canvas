/** Pure dwell timer: pick a target after the pointer rests on it for `ms`. */
export class Dwell {
  private target: string | null = null;
  private start = 0;
  constructor(public ms = 600) {}

  update(target: string | null, now: number): { progress: number; picked: boolean } {
    if (target !== this.target) {
      this.target = target;
      this.start = now;
    }
    if (target === null) return { progress: 0, picked: false };
    const progress = Math.min((now - this.start) / this.ms, 1);
    if (progress >= 1) {
      this.start = now; // require a fresh dwell before picking again
      return { progress: 1, picked: true };
    }
    return { progress, picked: false };
  }
}
