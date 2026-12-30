import { Dwell } from "./dwell";
import type { Pt } from "./view";

export type Control = {
  id: string;
  dock: "colors" | "brushes" | "actions";
  tip: string;
  /** Inner HTML: an icon, swatch or dot. */
  face: string;
  press: () => void;
  on?: () => boolean;
  enabled?: () => boolean;
  /** Keep firing while the hand rests on it. */
  repeat?: boolean;
  /** Start a new visual group. */
  gap?: boolean;
};

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const ICON = {
  pen: icon("M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"),
  marker: icon("M9 14l-3 3v3h5l2-2M9 14l8-10 4 3-8 11zM3 21h4"),
  neon: icon("M13 2L5 13h6l-1 9 9-12h-6z"),
  eraser: icon("M8 20l-5-5L14 4l6 6-10 10zM9 9l6 6M8 20h12"),
  laser: icon("M4 20L14 10M18 3v3M18 9v3M13.5 7.5h3M19.5 7.5h3"),
  undo: icon("M9 6L4 11l5 5M4 11h10a5 5 0 010 10h-2"),
  redo: icon("M15 6l5 5-5 5M20 11H10a5 5 0 000 10h2"),
  shapes: icon("M4 4h9v9H4zM16 10a5.5 5.5 0 11-5.5 6"),
  text: icon("M5 7V4h14v3M12 4v16M9 20h6"),
  backdrop: icon("M4 5h16v14H4zM4 15l5-4 4 3 3-2 4 3"),
  save: icon("M12 3v12M7 10l5 5 5-5M4 20h16"),
  clear: icon("M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"),
};

/** Forgiveness around each button, in px: a hand is far less precise than a mouse. */
const REACH = 9;

export class Controls {
  private els = new Map<string, HTMLButtonElement>();
  private dwell = new Dwell(600);

  constructor(private list: Control[]) {
    for (const c of list) {
      const dock = document.getElementById("dock-" + c.dock)!;
      if (c.gap) dock.append(document.createElement("hr"));
      const el = document.createElement("button");
      el.className = "tool";
      el.innerHTML = c.face;
      el.dataset.tip = c.tip;
      el.setAttribute("aria-label", c.tip);
      el.onclick = () => { this.press(c); el.blur(); }; // keep Space/Enter from re-pressing it
      dock.append(el);
      this.els.set(c.id, el);
    }
    this.refresh();
  }

  press(c: Control) {
    if (c.enabled && !c.enabled()) return;
    c.press();
    this.refresh();
  }

  refresh() {
    for (const c of this.list) {
      const el = this.els.get(c.id)!;
      if (c.on) { el.classList.toggle("on", c.on()); el.setAttribute("aria-pressed", String(c.on())); }
      if (c.enabled) el.disabled = !c.enabled();
    }
  }

  /** Nearest control to a client-pixel point, or null. */
  at(p: Pt): Control | null {
    let best: Control | null = null, near = REACH;
    for (const c of this.list) {
      const r = this.els.get(c.id)!.getBoundingClientRect();
      const gap = Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));
      if (gap < near) { near = gap; best = c; }
    }
    return best;
  }

  /** Highlight what the hand aims at; with `dwelling`, press it once held long enough. */
  aim(hit: Control | null, dwelling: boolean, now: number) {
    const { progress, picked } = this.dwell.update(dwelling && hit ? hit.id : null, now, hit?.repeat);
    this.els.forEach((el, id) => {
      el.classList.toggle("aimed", id === hit?.id);
      el.style.setProperty("--p", id === hit?.id ? String(progress) : "0");
    });
    if (picked && hit) this.press(hit);
  }
}
