/** Stroke points are normalized 0..1 so they survive resizes and any devicePixelRatio. */
type P = { x: number; y: number };
export type Stroke = { color: string; width: number; erase: boolean; points: { x: number; y: number }[] };

export class InkCanvas {
  ctx: CanvasRenderingContext2D;
  strokes: Stroke[] = [];
  current: Stroke | null = null;
  color = "#ef4444";
  erase = false;

  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  /** Match the backing store to CSS size x devicePixelRatio, then replay strokes. */
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(this.canvas.clientWidth * dpr), h = Math.round(this.canvas.clientHeight * dpr);
    if (w === this.canvas.width && h === this.canvas.height) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.redraw();
  }

  begin(x: number, y: number) {
    this.current = { color: this.color, width: this.erase ? 40 : 8, erase: this.erase, points: [{ x, y }] };
    this.strokes.push(this.current);
  }

  extend(x: number, y: number) {
    if (!this.current) return this.begin(x, y);
    const pts = this.current.points;
    pts.push({ x, y });
    this.drawTail(this.current, this.current.points.length);
  }

  end() {
    if (this.current && this.current.points.length > 1) this.drawTail(this.current, this.current.points.length, true);
    this.current = null;
  }

  private mid(a: P, b: P): P { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

  /**
   * Incrementally draw smooth curves: quadratic segments between successive
   * midpoints with the sample as control point. Removes polyline corners that
   * make handwriting look (and OCR) worse.
   */
  private drawTail(s: Stroke, n: number, final = false) {
    const p = s.points;
    if (n === 2) { this.path(s, [p[0], this.mid(p[0], p[1])]); return; }
    if (n >= 3) {
      const from = this.mid(p[n - 3], p[n - 2]), ctrl = p[n - 2], to = this.mid(p[n - 2], p[n - 1]);
      this.path(s, [from, ctrl, to]);
    }
    if (final && n >= 2) this.path(s, [this.mid(p[n - 2], p[n - 1]), p[n - 1]]);
  }

  /** 2 points = line, 3 points = quadratic (normalized coords). */
  private path(s: Stroke, q: P[]) {
    const c = this.ctx;
    const W = this.canvas.width, H = this.canvas.height, dpr = window.devicePixelRatio || 1;
    c.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    c.strokeStyle = s.color;
    c.lineWidth = s.width * dpr;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(q[0].x * W, q[0].y * H);
    if (q.length === 3) c.quadraticCurveTo(q[1].x * W, q[1].y * H, q[2].x * W, q[2].y * H);
    else c.lineTo(q[1].x * W, q[1].y * H);
    c.stroke();
  }

  undo() {
    this.strokes.pop();
    this.redraw();
  }

  clear() {
    this.strokes = [];
    this.redraw();
  }

  redraw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const s of this.strokes) {
      for (let n = 2; n <= s.points.length; n++) {
        this.drawTail(s, n, n === s.points.length && s !== this.current);
      }
    }
  }
}
