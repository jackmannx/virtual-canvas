/** Undo/redo over immutable snapshots. Snapshots share items, so this stays cheap. */
export class History<T> {
  private past: T[] = [];
  private future: T[] = [];
  constructor(public now: T, private limit = 200) {}

  push(next: T) {
    this.past.push(this.now);
    if (this.past.length > this.limit) this.past.shift();
    this.now = next;
    this.future = [];
  }
  undo(): boolean {
    if (!this.past.length) return false;
    this.future.push(this.now);
    this.now = this.past.pop()!;
    return true;
  }
  redo(): boolean {
    if (!this.future.length) return false;
    this.past.push(this.now);
    this.now = this.future.pop()!;
    return true;
  }
  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }
}
