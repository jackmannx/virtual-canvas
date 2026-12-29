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

function paint(sigma: number) {
  ctx.fillStyle = "#777"; ctx.fillRect(0, 0, W, H);
  if (step.hidden) return;
  const h = 300, w = (img.width * h) / img.height;
  ctx.drawImage(img, W / 2 - w / 2 + step.x, H / 2 - h / 2 + step.y, w, h);
  const d = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * sigma;
    d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n;
  }
  ctx.putImageData(d, 0, 0);
}

const status = () => document.getElementById("status-text")!.textContent!;

export async function setup(name: string) {
  await photo(name);
  paint(0);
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
export async function run(n: number, path: (i: number) => Step, o: { sigma?: number; seen?: (i: number, status: string) => void } = {}) {
  for (let i = 0; i < n; i++) {
    step = path(i);
    paint(o.sigma ?? 8);
    clock += 1000 / 30;
    const f = frame!; frame = null; f();
    o.seen?.(i, status());
    if (i % 15 === 14) await new Promise((r) => setTimeout(r));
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
