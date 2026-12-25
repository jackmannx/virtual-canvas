import { createWorker, type Worker } from "tesseract.js";

let worker: Promise<Worker> | null = null;
const getWorker = () => (worker ??= createWorker("eng"));

export async function recognize(canvas: HTMLCanvasElement): Promise<string> {
  const w = await getWorker();
  const { data } = await w.recognize(canvas);
  return data.text.trim();
}
