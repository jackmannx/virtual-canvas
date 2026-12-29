import { HandLandmarker } from "@mediapipe/tasks-vision";
// Served from the installed package, so the WASM can never drift from the JS API version.
import wasmLoaderPath from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import wasmBinaryPath from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";

export type Landmark = { x: number; y: number; z: number };
export type Hand = Landmark[]; // 21 landmarks
export type TrackedHand = {
  /** Camera-normalized 0..1, for positions on screen. */
  image: Hand;
  /** Same points in units of frame height on every axis, for distances and angles. */
  hand: Hand;
  /** Metres, 3D, independent of camera position: for finger poses. */
  world: Hand;
};

const MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

/** Normalized x is a fraction of width and y of height; without this, distances change as the hand turns. */
export const isotropic = (h: Hand, aspect: number): Hand => h.map((p) => ({ x: p.x * aspect, y: p.y, z: p.z * aspect }));

export async function createTracker() {
  const make = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: "VIDEO",
      numHands: 1,
    });
  const landmarker = await make("GPU").catch(() => make("CPU"));
  let lastTs = -1;
  return {
    detect(video: HTMLVideoElement | HTMLCanvasElement, ts = performance.now()): TrackedHand | null {
      if (ts <= lastTs) return null;
      lastTs = ts;
      const res = landmarker.detectForVideo(video, ts);
      const image = res.landmarks[0], world = res.worldLandmarks[0];
      if (!image || !world) return null;
      const aspect = "videoWidth" in video ? video.videoWidth / video.videoHeight : video.width / video.height;
      return { image, world, hand: isotropic(image, aspect) };
    },
  };
}
