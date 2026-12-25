/** Stroke points are normalized 0..1 so they survive resizes and any devicePixelRatio. */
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
    this.current = { color: this.color, width: this.erase ? 40 : 6, erase: this.erase, points: [{ x, y }] };
    this.strokes.push(this.current);
  }

  extend(x: number, y: number) {
    if (!this.current) return this.begin(x, y);
    const pts = this.current.points;
    const prev = pts[pts.length - 1];
    pts.push({ x, y });
    this.segment(this.current, prev, { x, y });
  }

  end() { this.current = null; }

  private segment(s: Stroke, a: { x: number; y: number }, b: { x: number; y: number }) {
    const c = this.ctx;
    const W = this.canvas.width, H = this.canvas.height, dpr = window.devicePixelRatio || 1;
    a = { x: a.x * W, y: a.y * H };
    b = { x: b.x * W, y: b.y * H };
    c.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    c.strokeStyle = s.color;
    c.lineWidth = s.width * dpr;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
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
      for (let i = 1; i < s.points.length; i++) this.segment(s, s.points[i - 1], s.points[i]);
    }
  }
}
