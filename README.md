# Air Canvas

Draw in the air with your hand and a webcam. Everything runs in the browser: MediaPipe tracks the hand, and Tesseract.js can turn your handwriting into text.

## Run
```bash
npm install
npm run dev     # open the printed address and allow the camera
npm test
npm run build
```
The hand model and OCR language data are downloaded on first use, then cached by the browser. Video never leaves your computer.

## Gestures
| Gesture | Action |
| --- | --- |
| Pinch thumb + index | Draw. On a button: press it |
| Keep still at the end of a shape | Tidy it. One undo gives your own version back |
| Index + middle up | Point. Hold over a button for 0.6 s to press it |
| Open palm, wave side to side | Clear (undo brings it back) |

The ring around the cursor closes as your fingers do, so you can see how close you are to drawing. Mouse, pen and touch always work too.

## Features
- Pen, marker, neon and eraser, in three sizes and eight colours
- Laser pointer that fades by itself, for presenting
- Tidy shapes: rough lines, circles, ellipses, rectangles and triangles snap clean, always or only when you pause
- Read handwriting, then copy it or replace the drawing with typed text
- Undo/redo, autosave in this browser, PNG and SVG export
- Camera, plain and dot-grid backgrounds

Press `?` in the app for keyboard shortcuts.

## Code
| File | Role |
| --- | --- |
| `main.ts` | Wires camera, gestures, controls and ink together |
| `tracker.ts` | MediaPipe hand model (GPU, CPU fallback) |
| `gestures.ts` | Pose per frame, debouncing, wave detection |
| `smoothing.ts` | 2D One-Euro filter |
| `curve.ts` | Smooth curve through the camera's samples |
| `view.ts` | Camera, screen and board coordinates |
| `canvas.ts` | Ink engine, brushes, export |
| `shapes.ts` · `history.ts` · `storage.ts` | Shape recognition, undo/redo, autosave |
| `controls.ts` · `dwell.ts` · `overlay.ts` · `ui.ts` | Docks, hold-to-press, cursor, panels |
| `ocr.ts` | OCR preprocessing and Tesseract |

`docs/air-canvas-architecture.pptx` describes the first version and predates the current tracking, ink engine and interface.

## Measuring tracking
`bench/` runs the real hand model on real hand photos moved along a known path, so changes can be scored rather than guessed. With the dev server running and the camera blocked, in the app's console:
```js
const d = await import("/bench/drive.ts");
await d.setup("pointing_up");
await d.writeAndScore(100); // error of the saved ink, in camera pixels
await d.writeCurve({ fps: 15, shutter: 0.5, light: 0.25 }); // rendered line, any camera
```

| Letter-sized loops at 30 fps, 960×540 | Mean error |
| --- | --- |
| Hand model alone | 0.65 px |
| First version, after its smoothing filter | 7.2 px |
| Now, full app | 1.6 px |

`writeCurve` scores the line as drawn, including between samples (constant lag is not counted):

| Camera | Straight between samples | Now |
| --- | --- | --- |
| 30 fps | 1.1 px | 0.34 px |
| 15 fps | 3.6 px | 0.55 px |
| 10 fps | 6.1 px | 0.94 px |
| 30 fps, writing twice as fast | 3.7 px | 0.84 px |
| 30 fps, full motion blur | 1.6 px | 0.72 px |
| 15 fps, twice as fast, blurred | 10.6 px | 6.4 px |

Brightening dim frames before detection was tried and dropped: the model already copes, and the error did not change meaningfully. Heavy sensor noise in the dark does lose the hand.

## Tuning
`smoothing.ts` (`minCutoff` steadiness when still, `beta` responsiveness when moving), `PINCH_ENTER` / `PINCH_EXIT` and `PoseTracker.HOLD_MS` in `gestures.ts`.

## Known limits
- The bench has no pinch photo: it simulates the pinch by moving the detected thumb. Pinch thresholds still need tuning against live webcams.
- Blur, dim light and noise in the bench are simulated, not from a real webcam.
- Fast writing on a slow, blurry camera is still inaccurate. More light gives shorter exposures and helps most.
- OCR works best on large, separate capitals. Cursive is poor.
