/**
 * End-to-end driver for the real app, for use from the console of a dev page:
 *   const d = await import("/bench/drive.ts"); await d.setup("pointing_up");
 *   await d.run(60, (i) => ({ x: i * 3, y: 0, pinch: true }));
 *
 * It replaces the camera with a photo of a hand at a known position and steps the
 * app frame by frame on a simulated 30 fps clock. The hand model is the real one.
 * There is no licensed pinch photo, so `pinch` moves the detected thumb tip onto the
 * index tip; everything else is what the model saw.
 */
import { getStrokePoints } from "perfect-freehand";
import { STREAMLINE } from "../src/canvas";
import { smoothCurve } from "../src/curve";
import { HandLandmarker, type HandLandmarkerResult } from "@mediapipe/tasks-vision";

export type Step = { x: number; y: number; pinch?: boolean; hidden?: boolean };
const W = 960, H = 540;
const cam = Object.assign(document.createElement("canvas"), { width: W, height: H });
const ctx = cam.getContext("2d", { willReadFrequently: true })!;
let img: HTMLImageElement, step: Step = { x: 0, y: 0 }, clock = performance.now();
let frame: (() => void) | null = null;
export const cost: number[] = [];

export async function photo(name: string) {
  img = new Image();
  img.crossOrigin = "anonymous";
  img.src = `https://storage.googleapis.com/mediapipe-assets/${name}.jpg`;
  await img.decode();
}

/** What the simulated camera is like. `shutter` is the exposure as a share of the frame time. */
export type Camera = { fps?: number; sigma?: number; shutter?: number; light?: number };

function paint({ sigma = 8, shutter = 0, light = 1 }: Camera, from: Step = step) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#777"; ctx.fillRect(0, 0, W, H);
  if (step.hidden) return;
  const h = 300, w = (img.width * h) / img.height;
  // Motion blur: average the hand's positions over the exposure, ending at its position now.
  const n = shutter ? 12 : 1;
  for (let k = 0; k < n; k++) {
    const back = n > 1 ? shutter * (1 - k / (n - 1)) : 0;
    ctx.globalAlpha = 1 / (k + 1);
    ctx.drawImage(img, W / 2 - w / 2 + step.x + (from.x - step.x) * back, H / 2 - h / 2 + step.y + (from.y - step.y) * back, w, h);
  }
  ctx.globalAlpha = 1;
  const d = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * sigma;
    for (let c = 0; c < 3; c++) d.data[i + c] = d.data[i + c] * light + n;
  }
  ctx.putImageData(d, 0, 0);
}

/** Let the page breathe. Not setTimeout: hidden tabs throttle that to once a second. */
const breathe = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

const status = () => document.getElementById("status-text")!.textContent!;

export async function setup(name: string) {
  await photo(name);
  paint({ sigma: 0 });
  const now = performance.now.bind(performance);
  const detect = HandLandmarker.prototype.detectForVideo as (v: TexImageSource, t: number) => HandLandmarkerResult;
  HandLandmarker.prototype.detectForVideo = function (_: TexImageSource, t: number) {
    const t0 = now(), r = detect.call(this, cam, t);
    cost.push(now() - t0);
    if (step.pinch) for (const set of [r.landmarks, r.worldLandmarks]) if (set[0]) set[0][4] = { ...set[0][8], x: set[0][8].x + 0.004 };
    return r;
  } as typeof HandLandmarker.prototype.detectForVideo;
  HTMLVideoElement.prototype.requestVideoFrameCallback = (cb) => { frame = () => cb(0, {} as VideoFrameCallbackMetadata); return 0; };
  navigator.mediaDevices.getUserMedia = async () => cam.captureStream(30);
  document.getElementById("retry")!.click();
  while (!frame) await new Promise((r) => setTimeout(r, 100));
  clock = now();
  performance.now = () => clock;
}

/** Step n frames; `seen` gets the status line after each. */
export async function run(n: number, path: (i: number) => Step, o: Camera & { seen?: (i: number, status: string) => void } = {}) {
  for (let i = 0; i < n; i++) {
    const from = i ? step : path(0);
    step = path(i);
    paint(o, from);
    clock += 1000 / (o.fps ?? 30);
    const f = frame!; frame = null; f();
    o.seen?.(i, status());
    if (i % 15 === 14) await breathe();
  }
  return status();
}

type Saved = { kind: string; points: { x: number; y: number }[] };
export const saved = (): Saved[] => JSON.parse(localStorage.getItem("air-canvas.board.v1") ?? "[]");
export const loops = (i: number): Step => ({ x: -120 + 2 * i + 28 * Math.cos(0.335 * i), y: 34 * Math.sin(0.335 * i), pinch: true });

/** Write `n` frames of letter-sized loops and score the saved ink against the true path, in camera px. */
export async function writeAndScore(n = 100, o: { sigma?: number; glitch?: number[] } = {}) {
  const before = saved().length, s = loops(0);
  await run(30, (i) => ({ x: (s.x * i) / 30, y: (s.y * i) / 30 }));
  await run(n, (i) => ({ ...loops(i), pinch: !o.glitch?.includes(i) }), o);
  await run(8, () => ({ ...loops(n - 1), pinch: false }), o);
  const made = saved().slice(before), pts = made.flatMap((m) => m.points);
  // Frames where the pinch dropped out are held back by the app, so they have no point.
  const inked = Array.from({ length: n }, (_, i) => i).filter((i) => !o.glitch?.includes(i));
  const ex = pts.map((p, k) => p.x * H + loops(inked[k]).x), ey = pts.map((p, k) => p.y * H - loops(inked[k]).y);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const mx = mean(ex), my = mean(ey), err = ex.map((x, i) => Math.hypot(x - mx, ey[i] - my));
  return { strokes: made.length, points: pts.length, meanErrPx: +mean(err).toFixed(2), maxErrPx: +Math.max(...err).toFixed(2) };
}

/**
 * Like writeAndScore, but for any camera: measures how far the drawn line strays from
 * the true path and how much of the path it misses, instead of pairing frames.
 * `speed` 1 is about 1.5 letters per second. Blur shows the hand slightly in the past,
 * which is lag and not a wrong shape, so that offset along the path is not counted.
 */
export async function writeCurve(cam: Camera & { speed?: number; seconds?: number } = {}) {
  const { fps = 30, speed = 1, seconds = 3.3 } = cam;
  const at = (sec: number) => loops(sec * 30 * speed), s = at(0);
  const before = saved().length, n = Math.round(seconds * fps);
  let lost = 0;
  await run(30, (i) => ({ x: (s.x * i) / 30, y: (s.y * i) / 30 }));
  await run(n, (i) => at(i / fps), { ...cam, seen: (_, st) => { if (st !== "Drawing") lost++; } });
  await run(10, () => ({ ...at((n - 1) / fps), pinch: false }));
  const made = saved().slice(before);
  if (!made.length) return { ...cam, strokes: 0, lost };
  // Score the line as rendered, and for comparison as straight segments between samples.
  const centre = (pts: P[]) => getStrokePoints(pts.map((p) => [p.x * H, p.y * H]), { streamline: STREAMLINE, size: 6 }).map((q) => ({ x: -q.point[0], y: q.point[1] }));
  const drawn = fit(made.map((m) => centre(smoothCurve(m.points, 0.012)))), straight = fit(made.map((m) => centre(m.points)));
  return { ...cam, strokes: made.length, lost, drawn, straight };

  function fit(lines: P[][]) {
  const truth = Array.from({ length: 600 }, (_, i) => at((i / 599) * ((n - 1) / fps)));
  const seg = (p: P, a: P, b: P) => {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return [a.x + t * dx - p.x, a.y + t * dy - p.y];
  };
  const nearest = (p: P, ls: P[][]) => {
    let best = [1e9, 1e9];
    for (const l of ls) for (let i = 1; i < l.length; i++) { const d = seg(p, l[i - 1], l[i]); if (Math.hypot(...d) < Math.hypot(...best)) best = d; }
    return best;
  };
  // The fingertip sits at a fixed offset from the photo's centre: find it by iterative fitting.
  const all = lines.flat(), avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  let ox = avg(truth.map((p) => p.x)) - avg(all.map((p) => p.x)), oy = avg(truth.map((p) => p.y)) - avg(all.map((p) => p.y));
  const moved = () => lines.map((l) => l.map((p) => ({ x: p.x + ox, y: p.y + oy })));
  for (let k = 0; k < 15; k++) {
    const d = truth.map((p) => nearest(p, moved()));
    ox -= avg(d.map((v) => v[0])); oy -= avg(d.map((v) => v[1]));
  }
  const miss = truth.map((p) => Math.hypot(...nearest(p, moved()))).sort((a, b) => a - b);
  return { meanPx: +avg(miss).toFixed(2), p95Px: +miss[570].toFixed(2), maxPx: +miss[599].toFixed(2) };
  }
}
type P = { x: number; y: number };
