import { expect, it } from "vitest";
import { Dwell } from "./dwell";

it("picks after the dwell time on one target", () => {
  const d = new Dwell(600);
  expect(d.update("red", 0).picked).toBe(false);
  expect(d.update("red", 650).picked).toBe(true);
});

it("resets when the hand leaves the toolbar", () => {
  const d = new Dwell(600);
  d.update("red", 0);
  d.update(null, 300);
  // coming back later must start a fresh dwell, not inherit the old timer
  expect(d.update("red", 700).picked).toBe(false);
  expect(d.update("red", 1350).picked).toBe(true);
});

it("restarts when moving to another tool", () => {
  const d = new Dwell(600);
  d.update("red", 0);
  expect(d.update("blue", 500).picked).toBe(false);
  expect(d.update("blue", 1000).picked).toBe(false);
  expect(d.update("blue", 1150).picked).toBe(true);
});

it("fires once per visit unless asked to repeat", () => {
  const once = new Dwell(600), again = new Dwell(600);
  const count = (d: Dwell, repeat: boolean) => {
    let n = 0;
    for (let t = 0; t <= 2000; t += 50) if (d.update("undo", t, repeat).picked) n++;
    return n;
  };
  expect(count(once, false)).toBe(1);
  expect(count(again, true)).toBe(3);
});
