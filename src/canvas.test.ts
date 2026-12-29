import { expect, it } from "vitest";
import { itemsToSVG, type Item } from "./canvas";

const S = { w: 800, h: 600 };
const line = (brush: "pen" | "eraser", x: number): Item =>
  ({ kind: "stroke", brush, color: "#f00", size: 0.01, points: [{ x, y: 0 }, { x: x + 0.1, y: 0 }, { x: x + 0.2, y: 0.1 }] });

it("exports an eraser as a mask over earlier ink only", () => {
  const svg = itemsToSVG([line("pen", 0), line("eraser", 0), line("pen", 0.2)], S, "#111");
  const inside = svg.match(/<g mask="url\(#e0\)">(.*?)<\/g>/)![1];
  expect(inside.match(/<path/g)).toHaveLength(1);
  expect(svg.slice(svg.indexOf("</g>"))).toContain("<path");
});
it("escapes recognized text", () => {
  const svg = itemsToSVG([{ kind: "text", text: "a<b & c", color: "#fff", size: 0.1, at: { x: 0, y: 0 } }], S, "#111");
  expect(svg).not.toContain("a<b");
});
