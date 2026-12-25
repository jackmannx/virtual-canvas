import { Dwell } from "./dwell";

export type Tool = { id: string; label: string; color?: string; erase?: boolean };

export const TOOLS: Tool[] = [
  { id: "red", label: "", color: "#ef4444" },
  { id: "blue", label: "", color: "#3b82f6" },
  { id: "green", label: "", color: "#22c55e" },
  { id: "white", label: "", color: "#f8fafc" },
  { id: "eraser", label: "⌫", erase: true },
];


export class Toolbar {
  els = new Map<string, HTMLElement>();
  dwell = new Dwell(600);

  constructor(root: HTMLElement, private onPick: (t: Tool) => void) {
    for (const t of TOOLS) {
      const el = document.createElement("div");
      el.className = "tool";
      el.textContent = t.label;
      if (t.color) el.style.background = t.color;
      el.onclick = () => this.pick(t);
      root.appendChild(el);
      this.els.set(t.id, el);
    }
    this.pick(TOOLS[0]);
  }

  pick(t: Tool) {
    this.els.forEach((el, id) => el.classList.toggle("active", id === t.id));
    this.onPick(t);
  }

  /** x,y in client pixels, or null when the hand isn't a pointer. Shows dwell progress on the tool. */
  hover(x: number | null, y: number, now: number) {
    const hit = x === null ? undefined : TOOLS.find((t) => {
      const r = this.els.get(t.id)!.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    const { progress, picked } = this.dwell.update(hit?.id ?? null, now);
    this.els.forEach((el, id) => el.style.setProperty("--p", id === hit?.id ? String(progress) : "0"));
    if (picked && hit) this.pick(hit);
  }
}
