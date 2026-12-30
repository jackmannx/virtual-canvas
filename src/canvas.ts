import { getStroke } from "perfect-freehand";
import { smoothCurve } from "./curve";
import { Rest } from "./dwell";
import { History } from "./history";
import { recognizeShape, type Shape } from "./shapes";
import { boardToPx, type Pt, type Size } from "./view";

export type Brush = "pen" | "marker" | "neon" | "eraser";
/** The laser is a pointer, not ink: it fades by itself and is never saved. */
export type Tool = Brush | "laser";
/** All positions and sizes are in board units (1 = stage height). */
export type Item =
  | { kind: "stroke"; brush: Brush; color: string; size: number; points: Pt[] }
  | { kind: "shape"; brush: Brush; color: string; size: number; points: Pt[]; closed: boolean }
  | { kind: "text"; text: string; color: string; size: number; at: Pt };

const WIDTH: Record<Brush, number> = { pen: 1, marker: 2.6, neon: 0.8, eraser: 4 };
/** Closing a fist passes through a pinch for a frame or two. A deliberate dot lasts longer. */
const MIN_HAND_STROKE_MS = 60;
/** Samples closer than this are tremor, and make the outline ragged. */
const MIN_STEP = 0.003;
const LASER_MS = 900;
export const STREAMLINE = 0.3;
export const TEXT_FONT = "ui-rounded, 'Segoe UI', system-ui, sans-serif";

/** Outline polygon -> smooth closed SVG path (also valid for Path2D). */
function outlinePath(o: number[][]): string {
  if (o.length < 2) return "";
  const f = (n: number) => n.toFixed(1);
  let s = `M${f(o[0][0])} ${f(o[0][1])}Q`;
  for (let i = 0; i < o.length; i++) {
    const [x0, y0] = o[i], [x1, y1] = o[(i + 1) % o.length];
    s += `${f(x0)} ${f(y0)} ${f((x0 + x1) / 2)} ${f((y0 + y1) / 2)} `;
  }
  return s + "Z";
}

function strokePath(points: Pt[], size: number, brush: Brush, s: Size): string {
  const even = brush === "marker" || brush === "eraser";
  return outlinePath(getStroke(smoothCurve(points, size).map((p) => { const q = boardToPx(p, s); return [q.x, q.y, p.pressure]; }), {
    size: size * WIDTH[brush] * s.h,
    thinning: even ? 0 : 0.45, // faster = thinner, like a real pen
    smoothing: 0.6,
    streamline: STREAMLINE,
    simulatePressure: false, // it reads speed from point spacing, which smoothCurve evens out
    last: true,
  }));
}

const polyPath = (points: Pt[], closed: boolean, s: Size) =>
  points.map((p, i) => { const q = boardToPx(p, s); return `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join("") + (closed ? "Z" : "");

export class InkCanvas {
  private tool: Tool = "pen";
  color = "#ff5d5d";
  size = 0.012;
  snapShapes = false;
  onChange: () => void = () => {};
  /** Called with the shape name when a stroke is tidied up. */
  onSnap: (name: string) => void = () => {};

  private history = new History<Item[]>([]);
  private current: { points: Pt[]; times: number[]; rest: Rest; tidy: Shape | null } | null = null;
  private trail: { p: Pt; t: number; start: boolean }[] = [];
  private base: CanvasRenderingContext2D;
  private top: CanvasRenderingContext2D;

  /** `ink` holds finished items; `live` holds only the stroke in progress, so long drawings stay fast. */
  constructor(public ink: HTMLCanvasElement, private live: HTMLCanvasElement) {
    this.base = ink.getContext("2d")!;
    this.top = live.getContext("2d")!;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(ink);
  }

  get brush() { return this.tool; }
  /** Changing brush mid-stroke finishes that stroke, so one stroke never mixes two brushes. */
  set brush(b: Tool) { if (b !== this.tool) this.end(true); this.tool = b; }
  get items() { return this.history.now; }
  get canUndo() { return this.history.canUndo; }
  get canRedo() { return this.history.canRedo; }
  get drawing() { return this.current !== null; }
  get stage(): Size { return { w: this.ink.clientWidth, h: this.ink.clientHeight }; }

  private resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(this.ink.clientWidth * dpr), h = Math.round(this.ink.clientHeight * dpr);
    if (!w || !h || (w === this.ink.width && h === this.ink.height)) return;
    for (const c of [this.ink, this.live]) { c.width = w; c.height = h; }
    this.redraw();
  }

  extend(p: Pt, now: number) {
    if (this.brush === "laser") {
      if (!this.trail.length) requestAnimationFrame(this.fadeLaser);
      this.trail.push({ p, t: now, start: !this.current });
    } else if (!this.current) this.trail = []; // both use the live layer
    this.current ??= { points: [], times: [], rest: new Rest(), tidy: null };
    if (this.current.tidy) return; // already snapped: wait for the pen to lift
    this.current.times.push(now);
    const prev = this.current.points[this.current.points.length - 1];
    if (this.brush === "laser") return;
    if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) >= MIN_STEP) {
      this.current.points.push(p);
      this.drawLive();
    }
    this.hold(now, p);
  }

  /** Resting at the end of a stroke tidies it. A still mouse sends no events, so call this on a timer for one. */
  hold(now: number, p = this.current?.points.at(-1)) {
    const c = this.current;
    if (!c || !p || c.tidy || this.brush === "eraser" || this.brush === "laser") return;
    if (!c.rest.update(p, c.points.length, now)) return;
    c.tidy = recognizeShape(c.points.slice(0, c.rest.from));
    if (!c.tidy) return;
    c.points.length = c.rest.from;
    this.onSnap(c.tidy.name);
    this.wipe(this.top);
    this.paint(this.top, this.asShape(c.tidy, this.brush));
  }
  private asShape(s: Shape, brush: Brush): Item {
    return { kind: "shape", brush, color: this.color, size: this.size, points: s.points, closed: s.closed };
  }

  /** Finish the stroke. A mouse click is always deliberate, so pass `keepBrief`. */
  end(keepBrief = false) {
    const c = this.current;
    if (!c) return;
    this.current = null;
    if (this.brush === "laser") return;
    this.wipe(this.top);
    const brief = c.times[c.times.length - 1] - c.times[0] < MIN_HAND_STROKE_MS;
    if (brief && !keepBrief) { this.redraw(); return; }

    const { points } = c, { brush, color, size } = this;
    const rough: Item = { kind: "stroke", brush, color, size, points };
    if (c.tidy) {
      // Two steps, so one undo gives the hand-drawn version back.
      const before = this.items;
      this.history.push([...before, rough]);
      this.commit([...before, this.asShape(c.tidy, brush)]);
      return;
    }
    const shape = this.snapShapes && brush !== "eraser" ? recognizeShape(points) : null;
    if (shape) this.onSnap(shape.name);
    this.add(shape ? this.asShape(shape, brush) : rough);
  }

  /** A comet tail: thick at the tip, thinning to nothing as it ages. */
  private fadeLaser = () => {
    const now = performance.now(), s = this.stage, c = this.top;
    this.trail = this.trail.filter((q) => now - q.t < LASER_MS);
    if (this.brush !== "laser") {
      this.trail = [];
      if (!this.current) this.wipe(c);
      return;
    }
    this.wipe(c);
    if (!this.trail.length) return;
    const k = c.canvas.width / s.w, px = Math.max(this.size, 0.009) * s.h;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.save();
    c.lineCap = "round"; c.shadowColor = this.color; c.shadowBlur = px * 1.5 * k;
    for (const [color, scale] of [[this.color, 1], ["#fff", 0.4]] as const) {
      c.strokeStyle = color;
      this.trail.forEach((q, i) => {
        const a = q.start || !i ? q.p : this.trail[i - 1].p, u = boardToPx(a, s), v = boardToPx(q.p, s);
        c.lineWidth = px * scale * Math.max(0.05, 1 - (now - q.t) / LASER_MS);
        c.beginPath(); c.moveTo(u.x, u.y); c.lineTo(v.x, v.y); c.stroke();
      });
    }
    c.restore();
    requestAnimationFrame(this.fadeLaser);
  };

  add(item: Item) { this.commit([...this.items, item]); }
  clear() { this.current = null; this.trail = []; if (this.items.length) this.commit([]); else this.redraw(); }
  undo() { if (this.history.undo()) this.changed(); }
  redo() { if (this.history.redo()) this.changed(); }
  /** Restore a saved board without making it undoable. */
  load(items: Item[]) { this.history = new History(items); this.redraw(); }

  /** Swap all handwriting for typed text in the same place. */
  replaceWithText(text: string) {
    const pts = this.items.flatMap((i) => (i.kind === "text" || i.brush === "eraser" ? [] : i.points));
    if (!pts.length) return;
    const x0 = Math.min(...pts.map((p) => p.x)), y0 = Math.min(...pts.map((p) => p.y)), y1 = Math.max(...pts.map((p) => p.y));
    const lines = text.split("\n").length;
    const size = Math.min(0.2, Math.max(0.04, (y1 - y0) / lines / 1.2));
    this.commit([{ kind: "text", text, color: this.color, size, at: { x: x0, y: y0 } }]);
  }

  private commit(items: Item[]) { this.history.push(items); this.changed(); }
  private changed() { this.redraw(); this.onChange(); }

  private wipe(c: CanvasRenderingContext2D) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  }

  private drawLive() {
    if (this.brush === "laser") return;
    const item: Item = { kind: "stroke", brush: this.brush, color: this.color, size: this.size, points: this.current!.points };
    // The eraser removes finished ink, so it has to act on the base layer directly.
    if (this.brush === "eraser") this.paint(this.base, { ...item, points: item.points.slice(-4) });
    else { this.wipe(this.top); this.paint(this.top, item); }
  }

  private redraw() {
    this.wipe(this.base);
    for (const i of this.items) this.paint(this.base, i);
  }

  private paint(c: CanvasRenderingContext2D, i: Item) {
    const s = this.stage, k = c.canvas.width / s.w;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.save();
    c.fillStyle = c.strokeStyle = i.color;
    if (i.kind === "text") {
      c.font = `600 ${i.size * s.h}px ${TEXT_FONT}`;
      c.textBaseline = "top";
      const at = boardToPx(i.at, s);
      i.text.split("\n").forEach((l, n) => c.fillText(l, at.x, at.y + n * i.size * s.h * 1.2));
      c.restore();
      return;
    }
    const px = i.size * WIDTH[i.brush] * s.h;
    const draw = (scale: number) => {
      if (i.kind === "stroke") c.fill(new Path2D(strokePath(i.points, i.size * scale, i.brush, s)));
      else {
        c.lineWidth = px * scale; c.lineJoin = c.lineCap = "round";
        c.stroke(new Path2D(polyPath(i.points, i.closed, s)));
      }
    };
    if (i.brush === "eraser") c.globalCompositeOperation = "destination-out";
    if (i.brush === "marker") c.globalAlpha = 0.55;
    if (i.brush === "neon") {
      c.shadowColor = i.color; c.shadowBlur = px * 2.5 * k;
      draw(1);
      c.shadowBlur = px * k;
      draw(1);
      c.shadowBlur = 0; c.fillStyle = c.strokeStyle = "#fff"; c.globalAlpha = 0.85;
      draw(0.4);
    } else draw(1);
    c.restore();
  }

  /** The board without glow or transparency, which confuse OCR. */
  plainCopy(): HTMLCanvasElement {
    const out = document.createElement("canvas");
    out.width = this.ink.width; out.height = this.ink.height;
    const c = out.getContext("2d")!;
    for (const i of this.items) this.paint(c, i.kind === "text" || i.brush === "eraser" ? i : { ...i, brush: "pen" });
    return out;
  }

  toPNG(background: string): Promise<Blob | null> {
    const out = document.createElement("canvas");
    out.width = this.ink.width; out.height = this.ink.height;
    const c = out.getContext("2d")!;
    c.fillStyle = background; c.fillRect(0, 0, out.width, out.height);
    c.drawImage(this.ink, 0, 0);
    return new Promise((r) => out.toBlob(r, "image/png"));
  }

  toSVG(background: string): string { return itemsToSVG(this.items, this.stage, background); }
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function itemsToSVG(items: Item[], s: Size, background: string): string {
  let body = "", defs = "", masks = 0;
  for (const i of items) {
    if (i.kind === "text") {
      const at = boardToPx(i.at, s), px = i.size * s.h;
      body += i.text.split("\n").map((l, n) =>
        `<text x="${at.x.toFixed(1)}" y="${(at.y + px * (0.85 + n * 1.2)).toFixed(1)}" font-size="${px.toFixed(1)}" font-weight="600" font-family="${esc(TEXT_FONT)}" fill="${i.color}">${esc(l)}</text>`).join("");
      continue;
    }
    const mark = (scale: number, color: string, extra = "") => (i.kind === "stroke"
      ? `<path d="${strokePath(i.points, i.size * scale, i.brush, s)}" fill="${color}"${extra}/>`
      : `<path d="${polyPath(i.points, i.closed, s)}" fill="none" stroke="${color}" stroke-width="${(i.size * WIDTH[i.brush] * s.h * scale).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`);
    if (i.brush === "eraser") {
      // An eraser hides everything drawn before it, and nothing after.
      const id = `e${masks++}`;
      defs += `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${s.w}" height="${s.h}"><rect width="100%" height="100%" fill="#fff"/>${mark(1, "#000")}</mask>`;
      body = `<g mask="url(#${id})">${body}</g>`;
    } else if (i.brush === "marker") body += mark(1, i.color, ' opacity=".55"');
    else if (i.brush === "neon") body += mark(1, i.color, ` style="filter:drop-shadow(0 0 ${(i.size * s.h).toFixed(1)}px ${i.color})"`) + mark(0.4, "#fff", ' opacity=".85"');
    else body += mark(1, i.color);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s.w} ${s.h}"><defs>${defs}</defs><rect width="100%" height="100%" fill="${background}"/>${body}</svg>`;
}
