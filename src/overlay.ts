import type { Pt } from "./view";

const FINGERS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [0, 17, 18, 19, 20], [5, 9, 13, 17]];

/** Hand outline and cursor, drawn in stage pixels. */
export class Overlay {
  private c: CanvasRenderingContext2D;
  constructor(private el: HTMLCanvasElement) { this.c = el.getContext("2d")!; }

  clear() {
    const k = window.devicePixelRatio || 1;
    const w = Math.round(this.el.clientWidth * k), h = Math.round(this.el.clientHeight * k);
    if (this.el.width !== w || this.el.height !== h) { this.el.width = w; this.el.height = h; }
    this.c.setTransform(k, 0, 0, k, 0, 0);
    this.c.clearRect(0, 0, w, h);
  }

  hand(p: Pt[]) {
    const c = this.c;
    c.strokeStyle = "rgb(255 255 255 / .28)"; c.lineWidth = 2; c.lineJoin = c.lineCap = "round";
    c.beginPath();
    for (const f of FINGERS) f.forEach((i, n) => (n ? c.lineTo(p[i].x, p[i].y) : c.moveTo(p[i].x, p[i].y)));
    c.stroke();
    c.fillStyle = "rgb(255 255 255 / .75)";
    for (const i of [4, 8, 12, 16, 20]) { c.beginPath(); c.arc(p[i].x, p[i].y, 3, 0, 7); c.fill(); }
  }

  /**
   * The ring closes onto the brush as the fingers do, so you can see how near you
   * are to drawing. closeness: 0 = open hand, 1 = pen down.
   */
  cursor(p: Pt, brushPx: number, color: string, closeness: number, drawing: boolean) {
    const c = this.c, r = Math.max(brushPx / 2, 4);
    c.lineWidth = 2.5;
    c.strokeStyle = "rgb(0 0 0 / .45)";
    const ring = r + 5 + (1 - closeness) * 20;
    c.beginPath(); c.arc(p.x, p.y, ring + 2, 0, 7); c.stroke();
    c.strokeStyle = color;
    c.beginPath(); c.arc(p.x, p.y, ring, 0, 7); c.stroke();
    c.fillStyle = color; c.globalAlpha = drawing ? 1 : 0.55;
    c.beginPath(); c.arc(p.x, p.y, drawing ? r : 3.5, 0, 7); c.fill();
    c.globalAlpha = 1;
  }
}
