import { expect, it } from "vitest";
import { OneEuro } from "./smoothing";

const variance = (a: number[]) => {
  const m = a.reduce((s, v) => s + v, 0) / a.length;
  return a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length;
};

it("passes the first sample through", () => {
  expect(new OneEuro().filter(42, 0)).toBe(42);
});

it("reduces jitter on a stationary point", () => {
  const f = new OneEuro();
  const raw: number[] = [], out: number[] = [];
  for (let i = 0; i < 60; i++) {
    const noisy = 0.5 + (i % 2 ? 0.003 : -0.003);
    raw.push(noisy);
    out.push(f.filter(noisy, i / 30));
  }
  expect(variance(out.slice(10))).toBeLessThan(variance(raw.slice(10)) / 4);
});

it("follows fast motion with little lag", () => {
  const f = new OneEuro();
  let y = 0;
  for (let i = 0; i < 30; i++) y = f.filter(i * 0.03, i / 30);
  expect(0.87 - y).toBeLessThan(0.03);
});

it("has negligible lag at handwriting speed in normalized units", () => {
  const f = new OneEuro();
  let y = 0, truth = 0;
  for (let i = 0; i < 30; i++) { truth = 0.2 + i * 0.03; y = f.filter(truth, i / 60); }
  // 60 fps, 1.8 screen-widths/s: should trail by well under 1.5% of the screen
  expect(truth - y).toBeLessThan(0.015);
});

it("still steadies a held fingertip in normalized units", () => {
  const f = new OneEuro();
  const out: number[] = [];
  for (let i = 0; i < 60; i++) out.push(f.filter(0.5 + (i % 2 ? 0.003 : -0.003), i / 60));
  const tail = out.slice(20);
  expect(Math.max(...tail) - Math.min(...tail)).toBeLessThan(0.003);
});
