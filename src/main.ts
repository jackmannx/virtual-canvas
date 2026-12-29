import { startCamera } from "./camera";
import { createTracker } from "./tracker";
import { drawSkeleton } from "./skeleton";
import { InkCanvas } from "./canvas";
import { INDEX_TIP, brushPoint, PinchState, isTwoFingers, isOpenPalm, WaveDetector } from "./gestures";
import { Toolbar } from "./toolbar";
import { recognize } from "./ocr";
import { showResult } from "./ui";
import { cameraToBoard, boardToPx } from "./view";
import { PointFilter } from "./smoothing";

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
const smooth = new PointFilter();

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

  const HAND_LOST_GRACE_MS = 150; // bridge single dropped detections mid-stroke
  let lastSeen = 0;

  const onFrame = () => {
    octx.clearRect(0, 0, overlay.width, overlay.height);
    const now = performance.now();
    const hand = mouseMode ? null : tracker.detect(video);
    if (hand) {
      lastSeen = now;
      if (showSkeleton) drawSkeleton(octx, hand);
      // two-finger pointer uses the index tip; drawing uses the pinch midpoint
      const stage = document.getElementById("stage")!.getBoundingClientRect();
      const size = { w: stage.width, h: stage.height };
      const raw = cameraToBoard(isTwoFingers(hand) ? hand[INDEX_TIP] : brushPoint(hand), { w: video.videoWidth, h: video.videoHeight }, size);
      const px = boardToPx(smooth.filter(raw, now / 1000), size);
      const x = px.x / size.w, y = px.y / size.h;
      if (isTwoFingers(hand)) {
        ink.end();
        toolbar.hover(stage.left + x * stage.width, stage.top + y * stage.height, now);
      } else {
        toolbar.hover(null, 0, now);
        if (pinch.update(hand)) ink.extend(x, y); else ink.end();
      }
      if (isOpenPalm(hand)) {
        if (wave.update(hand, now)) { ink.clear(); status.textContent = "Cleared"; }
      } else wave.reset();
    } else if (now - lastSeen > HAND_LOST_GRACE_MS) {
      toolbar.hover(null, 0, now); pinch.reset(); smooth.reset(); wave.reset(); ink.end();
    }
  };

  // Run exactly once per new camera frame (no duplicate inference, lowest latency).
  if ("requestVideoFrameCallback" in video) {
    const tick = () => { onFrame(); video.requestVideoFrameCallback(tick); };
    video.requestVideoFrameCallback(tick);
  } else {
    const tick = () => { onFrame(); requestAnimationFrame(tick); };
    tick();
  }
}

init().catch((e) => { status.textContent = "Error: " + e.message; console.error(e); });
