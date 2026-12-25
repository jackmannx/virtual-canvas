import { startCamera } from "./camera";

const video = document.getElementById("video") as HTMLVideoElement;
const status = document.getElementById("status")!;

async function init() {
  await startCamera(video);
  status.textContent = "Camera ready";
}

init();
