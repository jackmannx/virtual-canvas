/**
 * Ground-truth tracking bench. A real hand photo is composited onto a 960x540
 * "camera" canvas at a known offset per frame, with sensor noise, and run through
 * the real hand model. Since the offset is known, tracking error is measurable.
 */
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

type Pt = { x: number; y: number };
export type Path = "still" | "write" | "rotate";
const W = 960, H = 540, FPS = 30;
const MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const PHOTO = (n: string) => `https://storage.googleapis.com/mediapipe-assets/${n}.jpg`;

const canvas = document.getElementById("c") as HTMLCanvasElement;
const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

function load(src: string) {
  return new Promise<HTMLImageElement>((ok, bad) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i); i.onerror = () => bad(new Error("cannot load " + src)); i.src = src;
  });
}

/** Offsets in px. "write" is cursive-like loops drifting right, ~letter sized. */
export function offset(path: Path, i: number): Pt {
  const t = i / FPS;
  if (path !== "write") return { x: 0, y: 0 };
  return { x: -120 + 60 * t + 28 * Math.cos(2 * Math.PI * 1.6 * t), y: 34 * Math.sin(2 * Math.PI * 1.6 * t) };
}

function noise(sigma: number) {
  const d = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() + Math.random() + Math.random() - 1.5) * 2 * sigma;
    d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n;
  }
  ctx.putImageData(d, 0, 0);
}

type Opts = { path?: Path; frames?: number; sigma?: number; wasm?: string | { wasmLoaderPath: string; wasmBinaryPath: string }; delegate?: "GPU" | "CPU" };

async function capture(photo: string, o: Opts = {}) {
  const { path = "still", frames = 90, sigma = 8, delegate = "GPU" } = o;
  const wasm = o.wasm ?? "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";
  const lm = await HandLandmarker.createFromOptions(
    typeof wasm === "string" ? await FilesetResolver.forVisionTasks(wasm) : wasm,
    { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numHands: 1 },
  );
  const img = await load(PHOTO(photo));
  const k = (H * 0.8) / img.height;
  const out: { off: Pt; angle: number; hand: Pt[] | null; world: Pt[] | null; ms: number }[] = [];
  for (let i = 0; i < frames; i++) {
    const off = offset(path, i), angle = path === "rotate" ? (i / frames) * Math.PI / 2 : 0;
    ctx.fillStyle = "#777"; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2 + off.x, H / 2 + off.y); ctx.rotate(angle);
    ctx.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
    ctx.restore();
    noise(sigma);
    const t0 = performance.now();
    const r = lm.detectForVideo(canvas, (i + 1) * (1000 / FPS));
    out.push({ off, angle, ms: performance.now() - t0, hand: r.landmarks[0] ?? null, world: r.worldLandmarks[0] ?? null });
    if (i % 10 === 0) await new Promise((r) => setTimeout(r));
  }
  lm.close();
  return out;
}

const sd = (a: number[]) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); };
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** Raw tracking quality: error of the index tip against the known motion, in px of a 960x540 frame. */
function summary(c: Awaited<ReturnType<typeof capture>>) {
  const seen = c.filter((f) => f.hand);
  if (seen.length < 5) return { found: seen.length, frames: c.length };
  const ex = seen.map((f) => f.hand![8].x * W - f.off.x), ey = seen.map((f) => f.hand![8].y * H - f.off.y);
  return { frames: c.length, found: seen.length, jitterPx: +Math.hypot(sd(ex), sd(ey)).toFixed(2), msMedian: +median(c.map((f) => f.ms)).toFixed(1) };
}

Object.assign(window, { bench: { capture, summary } });
