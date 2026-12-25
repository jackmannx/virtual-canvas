import { createWorker, PSM, type Worker } from "tesseract.js";

let worker: Promise<Worker> | null = null;
// PSM.SINGLE_BLOCK: whiteboard doodles are a few lines of text, not a full page layout.
const getWorker = () =>
  (worker ??= createWorker("eng").then(async (w) => {
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    return w;
  }));

/** Alpha bounding box of drawn ink, or null if the canvas is empty. */
export function inkBounds(data: Uint8ClampedArray, w: number, h: number) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Tesseract wants dark text on a white page. Ink can be any colour (even white)
 * on a transparent canvas, so: recolour every drawn pixel black, crop to the
 * ink, pad, and composite on white.
 */
/** Scale so the drawing is ~160px tall: Tesseract is least accurate on huge or tiny glyphs. */
export function ocrScale(inkHeight: number) {
  return Math.min(3, Math.max(0.25, 160 / inkHeight));
}

export function prepareForOcr(src: HTMLCanvasElement, pad = 40): HTMLCanvasElement | null {
  const sctx = src.getContext("2d")!;
  const b = inkBounds(sctx.getImageData(0, 0, src.width, src.height).data, src.width, src.height);
  if (!b) return null;

  const k = ocrScale(b.h);
  const w = Math.round(b.w * k), h = Math.round(b.h * k);

  const out = document.createElement("canvas");
  out.width = w + pad * 2;
  out.height = h + pad * 2;
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out.width, out.height);

  const ink = document.createElement("canvas");
  ink.width = w;
  ink.height = h;
  const ictx = ink.getContext("2d")!;
  ictx.imageSmoothingQuality = "high";
  ictx.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, w, h);
  ictx.globalCompositeOperation = "source-in";
  ictx.fillStyle = "#000";
  ictx.fillRect(0, 0, w, h);

  // Thicken thin strokes slightly (cheap dilation) so glyph gaps don't split letters.
  const r = Math.max(1, Math.round(Math.min(w, h) / 150));
  for (let dx = -r; dx <= r; dx += r) for (let dy = -r; dy <= r; dy += r) ctx.drawImage(ink, pad + dx, pad + dy);
  return out;
}

export async function recognize(canvas: HTMLCanvasElement): Promise<string> {
  const prepared = prepareForOcr(canvas);
  if (!prepared) return "";
  const w = await getWorker();
  const { data } = await w.recognize(prepared);
  return data.text.trim();
}
