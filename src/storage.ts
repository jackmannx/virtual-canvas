import type { Item } from "./canvas";

const KEY = "air-canvas.board.v1";
const round = (_: string, v: unknown) => (typeof v === "number" ? Math.round(v * 1e5) / 1e5 : v);

/** Autosave to this browser. Storage can be full or blocked; drawing must go on regardless. */
export function saveBoard(items: Item[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items, round)); } catch { /* not saved */ }
}
export function loadBoard(): Item[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
