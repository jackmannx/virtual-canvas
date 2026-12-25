import { startCamera } from "./camera";
import { createTracker } from "./tracker";
import { drawSkeleton } from "./skeleton";
import { InkCanvas } from "./canvas";
import { INDEX_TIP, brushPoint, PinchState, isTwoFingers, isOpenPalm, WaveDetector } from "./gestures";
import { Toolbar } from "./toolbar";
import { recognize } from "./ocr";
import { showResult } from "./ui";
import { toCanvas } from "./coords";
import { OneEuro } from "./smoothing";

const video = document.getElementById("video") as HTMLVideoElement;
const overlay = document.getElementById("overlay") as HTMLCanvasElement;
const inkEl = document.getElementById("ink") as HTMLCanvasElement;
const status = document.getElementById("status")!;
const octx = overlay.getContext("2d")!;
const ink = new InkCanvas(inkEl);
const pinch = new PinchState();
const wave = new WaveDetector();
const toolbar = new Toolbar(document.getElementById("toolbar")!, (t) => {
  if (t.erase) ink.erase = true; else { ink.erase = false; ink.color = t.color!; }
});
const fx = new OneEuro(), fy = new OneEuro();

let showSkeleton = true;
let mouseMode = false;

addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "z") ink.undo();
  if (k === "c") ink.clear();
  if (k === "o") {
    status.textContent = "Reading…";
    recognize(inkEl).then((t) => { showResult(t); status.textContent = "Done"; })
      .catch((err) => { status.textContent = "OCR failed: " + err.message; });
  }
  if (k === "s") {
    const out = document.createElement("canvas");
    out.width = inkEl.width; out.height = inkEl.height;
    const c = out.getContext("2d")!;
    c.fillStyle = "#111"; c.fillRect(0, 0, out.width, out.height);
    c.drawImage(inkEl, 0, 0);
    const a = document.createElement("a");
    a.download = "air-canvas.png"; a.href = out.toDataURL("image/png"); a.click();
  }
  if (k === "d") showSkeleton = !showSkeleton;
  if (k === "m") { mouseMode = !mouseMode; status.textContent = mouseMode ? "Mouse mode" : "Hand mode"; }
});

inkEl.addEventListener("pointerdown", (e) => { if (mouseMode) ink.begin(e.offsetX / inkEl.clientWidth, e.offsetY / inkEl.clientHeight); });
inkEl.addEventListener("pointermove", (e) => { if (mouseMode && e.buttons) ink.extend(e.offsetX / inkEl.clientWidth, e.offsetY / inkEl.clientHeight); });
addEventListener("pointerup", () => { if (mouseMode) ink.end(); });
inkEl.style.pointerEvents = "auto";
overlay.style.pointerEvents = "none";

async function init() {
  try {
    await startCamera(video);
  } catch (e) {
    mouseMode = true;
    status.textContent = "Camera unavailable (" + (e as Error).name + ") - mouse mode: drag to draw";
    return;
  }
  status.textContent = "Loading hand model…";
  const tracker = await createTracker();
  status.textContent = "Ready";
  overlay.width = video.videoWidth;
  overlay.height = video.videoHeight;

  const loop = () => {
    octx.clearRect(0, 0, overlay.width, overlay.height);
    const hand = mouseMode ? null : tracker.detect(video);
    if (hand) {
      if (showSkeleton) drawSkeleton(octx, hand);
      // two-finger pointer uses the index tip; drawing uses the pinch midpoint
      const raw = toCanvas(isTwoFingers(hand) ? hand[INDEX_TIP] : brushPoint(hand), 1, 1);
      const t = performance.now() / 1000;
      const x = fx.filter(raw.x, t), y = fy.filter(raw.y, t);
      const stage = document.getElementById("stage")!.getBoundingClientRect();
      if (isTwoFingers(hand)) {
        ink.end();
        toolbar.hover(stage.left + x * stage.width, stage.top + y * stage.height, performance.now());
      } else {
        toolbar.hover(null, 0, performance.now());
        if (pinch.update(hand)) ink.extend(x, y); else ink.end();
      }
      if (isOpenPalm(hand)) {
        if (wave.update(hand, performance.now())) { ink.clear(); status.textContent = "Cleared"; }
      } else wave.reset();
    } else { toolbar.hover(null, 0, performance.now()); pinch.reset(); fx.reset(); fy.reset(); ink.end(); }
    requestAnimationFrame(loop);
  };
  loop();
}

init().catch((e) => { status.textContent = "Error: " + e.message; console.error(e); });
