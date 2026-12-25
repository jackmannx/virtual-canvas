import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

export type Landmark = { x: number; y: number; z: number };
export type Hand = Landmark[]; // 21 landmarks, normalized 0..1

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

export async function createTracker() {
  const fileset = await FilesetResolver.forVisionTasks(WASM);
  const landmarker = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
    runningMode: "VIDEO",
    numHands: 1,
  });
  let lastTs = -1;
  return {
    detect(video: HTMLVideoElement): Hand | null {
      const ts = performance.now();
      if (ts <= lastTs) return null;
      lastTs = ts;
      const res = landmarker.detectForVideo(video, ts);
      return res.landmarks[0] ?? null;
    },
  };
}
