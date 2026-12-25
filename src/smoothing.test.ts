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
    const noisy = 100 + (i % 2 ? 3 : -3);
    raw.push(noisy);
    out.push(f.filter(noisy, i / 30));
  }
  expect(variance(out.slice(10))).toBeLessThan(variance(raw.slice(10)) / 4);
});

it("follows fast motion with little lag", () => {
  const f = new OneEuro();
  let y = 0;
  for (let i = 0; i < 30; i++) y = f.filter(i * 40, i / 30);
  expect(1160 - y).toBeLessThan(120);
});
