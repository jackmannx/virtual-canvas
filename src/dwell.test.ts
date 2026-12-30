import { describe, expect, it } from "vitest";
import { Dwell, Rest } from "./dwell";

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

describe("Rest", () => {
  it("fires after holding still through tremor, and says where the rest began", () => {
    const r = new Rest(600, 0.014);
    let t = 0, n = 0;
    for (let i = 0; i < 10; i++) expect(r.update({ x: i * 0.03, y: 0 }, ++n, (t += 33))).toBe(false);
    let fired = 0;
    for (let i = 0; i < 20 && !fired; i++) if (r.update({ x: 0.27 + (i % 2 ? 0.006 : -0.006), y: 0.004 }, ++n, (t += 33))) fired = i;
    expect(fired * 33).toBeGreaterThan(550);
    expect(r.from).toBe(10);
  });
  it("never fires while moving slowly", () => {
    const r = new Rest(600, 0.014);
    for (let i = 0; i < 100; i++) expect(r.update({ x: i * 0.002, y: 0 }, i, i * 33)).toBe(false);
  });
});
