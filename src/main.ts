import { startCamera } from "./camera";
import { createTracker } from "./tracker";
import { drawSkeleton } from "./skeleton";

const video = document.getElementById("video") as HTMLVideoElement;
const overlay = document.getElementById("overlay") as HTMLCanvasElement;
const status = document.getElementById("status")!;
const octx = overlay.getContext("2d")!;

async function init() {
  await startCamera(video);
  status.textContent = "Loading hand model…";
  const tracker = await createTracker();
  status.textContent = "Ready";
  overlay.width = video.videoWidth;
  overlay.height = video.videoHeight;

  const loop = () => {
    octx.clearRect(0, 0, overlay.width, overlay.height);
    const hand = tracker.detect(video);
    if (hand) drawSkeleton(octx, hand);
    requestAnimationFrame(loop);
  };
  loop();
}

init();
