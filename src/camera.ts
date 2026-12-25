export async function startCamera(video: HTMLVideoElement): Promise<void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Smaller + higher fps = less decode/inference work and fresher frames.
    video: { width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 60 }, facingMode: "user" },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
}
