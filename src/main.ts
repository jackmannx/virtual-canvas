import { startCamera } from "./camera";
import { InkCanvas, type Tool } from "./canvas";
import { Controls, ICON, type Control } from "./controls";
import { PINCH_ENTER, pinchRatio, pointer, PoseTracker, WaveDetector, type Pose } from "./gestures";
import { recognize } from "./ocr";
import { Overlay } from "./overlay";
import { PointFilter } from "./smoothing";
import { loadBoard, saveBoard } from "./storage";
import { createTracker, type TrackedHand } from "./tracker";
import { download, hideGuide, setFps, setStatus, showResult } from "./ui";
import { boardToPx, cameraToBoard, pxToBoard, type Pt } from "./view";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const video = $<HTMLVideoElement>("video"), inkEl = $<HTMLCanvasElement>("ink");
const ink = new InkCanvas(inkEl, $<HTMLCanvasElement>("live"));
const overlay = new Overlay($<HTMLCanvasElement>("overlay"));

const COLORS: [string, string][] = [
  ["Coral", "#ff5d5d"], ["Amber", "#ffb02e"], ["Lemon", "#ffe94a"], ["Mint", "#4fe3a1"],
  ["Sky", "#4cc3ff"], ["Violet", "#a48bff"], ["Pink", "#ff7ac8"], ["White", "#f6f8fb"],
];
const SIZES = [0.007, 0.012, 0.022];
const BACKDROPS = ["camera", "board", "grid"];
const BOARD_COLOR = "#0c1016";

// ---- actions ----
function setColor(c: string) {
  ink.color = c;
  if (ink.brush === "eraser") ink.brush = "pen"; // picking a colour means you want to draw
  document.documentElement.style.setProperty("--ink", c);
}
function stepSize(by: number) {
  const i = SIZES.indexOf(ink.size) + by;
  ink.size = SIZES[Math.max(0, Math.min(SIZES.length - 1, i))];
}
function nextBackdrop() {
  const b = document.body.dataset;
  b.backdrop = BACKDROPS[(BACKDROPS.indexOf(b.backdrop!) + 1) % BACKDROPS.length];
}
function clearBoard() { ink.clear(); setStatus("Cleared. Undo brings it back", "off", 2500); }
async function savePng() {
  const png = await ink.toPNG(BOARD_COLOR);
  if (png) { download(png, "air-canvas.png"); setStatus("Saved PNG", "off", 1500); }
}
function saveSvg() {
  download(new Blob([ink.toSVG(BOARD_COLOR)], { type: "image/svg+xml" }), "air-canvas.svg");
  setStatus("Saved SVG", "off", 1500);
}
async function readText() {
  setStatus("Reading handwriting", "off", 60_000);
  try {
    const t = await recognize(ink.plainCopy());
    setStatus("Done", "off", 1);
    showResult(t, (s) => ink.replaceWithText(s));
  } catch (e) { setStatus("Could not read: " + (e as Error).message, "off", 5000); }
}
function toggleShapes() {
  ink.snapShapes = !ink.snapShapes;
  setStatus(ink.snapShapes ? "Tidy shapes on" : "Tidy shapes off", "off", 1500);
}

const brush = (id: Tool, tip: string): Control =>
  ({ id, dock: "brushes", tip, face: ICON[id], press: () => { ink.brush = id; }, on: () => ink.brush === id });

const controls = new Controls([
  ...COLORS.map(([name, c]): Control => ({
    id: name, dock: "colors", tip: name, face: `<span class="swatch" style="--c:${c}"></span>`,
    press: () => setColor(c), on: () => ink.color === c && ink.brush !== "eraser",
  })),
  { id: "undo", dock: "colors", gap: true, tip: "Undo", face: ICON.undo, press: () => ink.undo(), enabled: () => ink.canUndo, repeat: true },
  { id: "redo", dock: "colors", tip: "Redo", face: ICON.redo, press: () => ink.redo(), enabled: () => ink.canRedo, repeat: true },
  brush("pen", "Pen"), brush("marker", "Marker"), brush("neon", "Neon"), brush("eraser", "Eraser"), brush("laser", "Laser pointer"),
  ...SIZES.map((s, i): Control => ({
    id: "size" + i, dock: "brushes", gap: i === 0, tip: ["Fine", "Medium", "Bold"][i],
    face: `<span class="dot" style="width:${5 + i * 6}px;height:${5 + i * 6}px"></span>`,
    press: () => { ink.size = s; }, on: () => ink.size === s,
  })),
  { id: "shapes", dock: "actions", tip: "Tidy shapes", face: ICON.shapes, press: toggleShapes, on: () => ink.snapShapes },
  { id: "text", dock: "actions", tip: "Read handwriting", face: ICON.text, press: readText },
  { id: "backdrop", dock: "actions", tip: "Background", face: ICON.backdrop, press: nextBackdrop },
  { id: "save", dock: "actions", tip: "Save PNG", face: ICON.save, press: savePng },
  { id: "clear", dock: "actions", gap: true, tip: "Clear", face: ICON.clear, press: clearBoard },
]);

ink.onChange = () => { saveBoard(ink.items); controls.refresh(); };
ink.onSnap = (name) => setStatus(name[0].toUpperCase() + name.slice(1), "off", 1200);
ink.load(loadBoard());
if (ink.items.length) hideGuide();

let showHand = true, paused = false;
addEventListener("keydown", (e) => {
  if (e.altKey) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k !== "z") return; // leave browser shortcuts alone
    e.preventDefault();
  }
  const keys: Record<string, () => void> = {
    z: () => (e.shiftKey ? ink.redo() : ink.undo()), c: clearBoard, o: readText, s: savePng, v: saveSvg,
    h: toggleShapes, b: nextBackdrop,
    p: () => { ink.brush = "pen"; }, k: () => { ink.brush = "marker"; }, n: () => { ink.brush = "neon"; }, e: () => { ink.brush = "eraser"; }, l: () => { ink.brush = "laser"; },
    "[": () => stepSize(-1), "]": () => stepSize(1),
    d: () => { showHand = !showHand; },
    m: () => { paused = !paused; setStatus(paused ? "Hand tracking paused" : "Hand tracking on", "off", 1500); },
    f: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); },
    "?": () => { $("help").hidden = !$("help").hidden; },
    escape: () => { $("help").hidden = $("result").hidden = true; },
  };
  const n = Number(k);
  if (n >= 1 && n <= COLORS.length) setColor(COLORS[n - 1][1]);
  else if (keys[k]) keys[k]();
  else return;
  controls.refresh();
});

// ---- mouse, pen, touch ----
let dragging = false, still = 0;
const drag = (e: PointerEvent) => {
  // Coalesced events keep every sample of a fast stroke, not just one per frame.
  const all = e.getCoalescedEvents?.() ?? [];
  for (const p of all.length ? all : [e]) ink.extend(pxToBoard({ x: p.clientX, y: p.clientY }, ink.stage), p.timeStamp);
};
inkEl.addEventListener("pointerdown", (e) => { if (e.button) return; dragging = true; inkEl.setPointerCapture(e.pointerId); hideGuide(); ink.end(); drag(e); still = window.setInterval(() => ink.hold(performance.now()), 100); });
inkEl.addEventListener("pointermove", (e) => { if (dragging) drag(e); });
for (const t of ["pointerup", "pointercancel"] as const) inkEl.addEventListener(t, () => { if (dragging) { dragging = false; clearInterval(still); ink.end(true); } });

// ---- hand ----
const poses = new PoseTracker(), wave = new WaveDetector(), smooth = new PointFilter();
const HAND_LOST_GRACE_MS = 150; // bridge dropped detections mid-stroke
/** Farther than a hand moves between frames, in stage heights: the model jumped to something else. */
const TELEPORT = 0.35;
const LABEL: Record<Pose, string> = { pinch: "Drawing", point: "Choosing", palm: "Wave to clear", rest: "Pinch to draw" };
let lastSeen = 0, lastPose: Pose = "rest", last: Pt | null = null, held: Pt | null = null, pressing = false;

function onHand(hand: TrackedHand, now: number) {
  lastSeen = now;
  const stage = ink.stage, cam = { w: video.videoWidth, h: video.videoHeight };
  const pose = poses.update(hand, now);

  // The pointer moves to a different finger when entering or leaving "point"; don't smooth across that.
  if ((pose === "point") !== (lastPose === "point")) { smooth.reset(); last = null; }
  // Start each stroke where the fingers met, not gliding over from the open hand.
  if (pose === "pinch" && lastPose !== "pinch") { smooth.reset(); last = null; }
  const raw = cameraToBoard(pointer(hand.image, pose), cam, stage);
  if (last && Math.hypot(raw.x - last.x, raw.y - last.y) > TELEPORT) { ink.end(); smooth.reset(); }
  last = raw;
  // Fingers look open but the release isn't certain yet: hold the pen still rather than
  // ink the wobble. If the pinch resumes, the line simply carries on.
  const opening = pose === "pinch" && poses.releasing;
  if (!opening || !held) held = smooth.filter(raw, now / 1000);
  const at = held, px = boardToPx(at, stage);

  const hit = ink.drawing ? null : controls.at(px);
  if (pose === "pinch") {
    if (lastPose !== "pinch" && hit) { pressing = true; controls.press(hit); }
    if (!pressing && !opening) { hideGuide(); ink.extend(at, now); }
  } else {
    pressing = false;
    if (lastPose === "pinch") ink.end();
  }
  controls.aim(hit, pose === "point", now);

  if (pose !== "palm") wave.reset();
  else if (wave.update(hand.hand, now)) clearBoard();

  if (showHand) overlay.hand(hand.image.map((p) => boardToPx(cameraToBoard(p, cam, stage), stage)));
  const closeness = pose === "pinch" ? 1 : Math.max(0, Math.min(1, 1 - (pinchRatio(hand.hand) - PINCH_ENTER) / 0.6));
  if (pose !== "palm") overlay.cursor(px, ink.size * stage.h, ink.brush === "eraser" ? "#fff" : ink.color, closeness, ink.drawing);
  setStatus(LABEL[pose], ink.drawing ? "draw" : "hand");
  lastPose = pose;
}

function onNoHand(now: number) {
  if (now - lastSeen <= HAND_LOST_GRACE_MS) return;
  if (!dragging) ink.end();
  poses.reset(); wave.reset(); smooth.reset(); controls.aim(null, false, now);
  last = null; lastPose = "rest"; pressing = false;
  setStatus(paused ? "Hand tracking paused" : "Show your hand to the camera");
}

async function init() {
  $("retry").hidden = true;
  setStatus("Waiting for camera");
  try { await startCamera(video); } catch (e) {
    const denied = (e as Error).name === "NotAllowedError";
    setStatus(denied ? "Camera blocked. Draw with mouse or touch" : "No camera found. Draw with mouse or touch");
    $("retry").hidden = false;
    return;
  }
  setStatus("Loading hand model");
  const tracker = await createTracker();

  let frames = 0, since = performance.now();
  const onFrame = () => {
    const now = performance.now();
    const hand = paused || dragging ? null : tracker.detect(video, now);
    overlay.clear();
    if (hand) onHand(hand, now); else onNoHand(now);
    frames++;
    if (now - since > 1000) { setFps(Math.round((frames * 1000) / (now - since))); frames = 0; since = now; }
  };
  // Exactly once per new camera frame: no duplicate inference, lowest latency.
  if ("requestVideoFrameCallback" in video) {
    const tick = () => { onFrame(); video.requestVideoFrameCallback(tick); };
    video.requestVideoFrameCallback(tick);
  } else {
    const tick = () => { onFrame(); requestAnimationFrame(tick); };
    tick();
  }
}
const start = () => init().catch((e) => { setStatus("Hand tracking failed: " + e.message); console.error(e); });
$("retry").onclick = start;
start();
