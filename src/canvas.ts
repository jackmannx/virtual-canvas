export type Stroke = { color: string; width: number; erase: boolean; points: { x: number; y: number }[] };

export class InkCanvas {
  ctx: CanvasRenderingContext2D;
  strokes: Stroke[] = [];
  current: Stroke | null = null;
  color = "#ef4444";
  erase = false;

  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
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
    c.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
    c.strokeStyle = s.color;
    c.lineWidth = s.width;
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
