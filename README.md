# Air Canvas

A webcam whiteboard: your index fingertip is the brush (MediaPipe Hand Landmarker), and a hotkey turns your handwriting into text with local OCR (Tesseract.js).

## Run
```bash
npm install
npm run dev     # open http://127.0.0.1:5173 and allow the camera
npm test        # gesture / smoothing / dwell / OCR-prep unit tests
npm run build
```
Hand model, WASM and OCR language data are fetched from CDNs on first load (then cached by the browser). No API keys; recognition runs in your browser.

## Gestures
| Gesture | Action |
| --- | --- |
| Pinch thumb + index | Draw at the index fingertip |
| Index + middle up | Pointer: hold over a colour/eraser for ~0.6s to pick it |
| Open palm, wave side to side | Clear the canvas |

## Hotkeys
`O` OCR the drawing · `Z` undo · `C` clear · `S` save PNG · `D` toggle skeleton · `M` mouse mode (draw with mouse; used automatically if the camera is unavailable)

## Docs
`docs/air-canvas-architecture.pptx`: architecture and file-by-file walkthrough (20 slides).

## Layout
`src/gestures.ts` pinch/two-finger/palm/wave detection · `smoothing.ts` One-Euro filter · `dwell.ts` toolbar dwell timer · `canvas.ts` strokes in normalized coords · `ocr.ts` preprocessing + Tesseract · `tracker.ts` MediaPipe

## Tuning
`src/smoothing.ts` (`minCutoff` = steadiness when still, `beta` = responsiveness when moving fast), `PinchState.ENTER/EXIT` in `src/gestures.ts` (pinch sensitivity), `HAND_LOST_GRACE_MS` in `src/main.ts`.

## Known limits
Gesture thresholds were validated with synthetic landmark tests, not tuned on a live webcam; expect to adjust `PinchState` / `WaveDetector` constants. OCR works best on printed-style capitals; cursive is poor. Shape snapping is not implemented.
