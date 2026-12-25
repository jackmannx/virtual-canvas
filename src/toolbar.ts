export type Tool = { id: string; label: string; color?: string; erase?: boolean };

export const TOOLS: Tool[] = [
  { id: "red", label: "", color: "#ef4444" },
  { id: "blue", label: "", color: "#3b82f6" },
  { id: "green", label: "", color: "#22c55e" },
  { id: "white", label: "", color: "#f8fafc" },
  { id: "eraser", label: "⌫", erase: true },
];

const DWELL_MS = 600;

export class Toolbar {
  els = new Map<string, HTMLElement>();
  dwellStart = 0;
  hovered: string | null = null;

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

  /** x,y in client pixels. Returns dwell progress 0..1 for the hovered tool. */
  hover(x: number, y: number, now: number): number {
    const hit = TOOLS.find((t) => {
      const r = this.els.get(t.id)!.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    if (!hit) return 0;
    if (this.hovered !== hit.id) { this.hovered = hit.id; this.dwellStart = now; }
    const p = (now - this.dwellStart) / DWELL_MS;
    if (p >= 1) { this.pick(hit); this.dwellStart = now; }
    return Math.min(p, 1);
  }
}
