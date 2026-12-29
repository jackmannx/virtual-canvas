import { expect, it } from "vitest";
import { History } from "./history";

it("undoes and redoes, including a clear", () => {
  const h = new History<string[]>([]);
  h.push(["a"]); h.push(["a", "b"]); h.push([]);
  h.undo(); expect(h.now).toEqual(["a", "b"]);
  h.undo(); expect(h.now).toEqual(["a"]);
  h.redo(); expect(h.now).toEqual(["a", "b"]);
});
it("drops the redo branch after a new change", () => {
  const h = new History(0);
  h.push(1); h.undo(); h.push(2);
  expect(h.redo()).toBe(false);
  expect(h.now).toBe(2);
});
it("reports when there is nothing to undo", () => {
  expect(new History(0).undo()).toBe(false);
});
