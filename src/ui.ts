const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const panel = $("result"), text = $("result-text"), place = $<HTMLButtonElement>("place"), copy = $<HTMLButtonElement>("copy");

export function showResult(t: string, onPlace: (t: string) => void) {
  text.textContent = t || "No text found. Large, separate capitals work best.";
  place.disabled = copy.disabled = !t;
  place.onclick = () => { onPlace(t); panel.hidden = true; };
  copy.textContent = "Copy";
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(t); copy.textContent = "Copied"; } catch { copy.textContent = "Copy failed"; }
  };
  panel.hidden = false;
}
$("close").onclick = () => (panel.hidden = true);

export type Live = "off" | "hand" | "draw";
let holdUntil = 0;
/** Steady status line. Pass `ms` for a message that should outlast per-frame updates. */
export function setStatus(t: string, live: Live = "off", ms = 0) {
  const now = performance.now();
  $("status").dataset.live = live;
  if (!ms && now < holdUntil) return;
  holdUntil = now + ms;
  if ($("status-text").textContent !== t) $("status-text").textContent = t;
}
export const setFps = (n: number) => { $("fps").textContent = n ? `${n} fps` : ""; };
export const hideGuide = () => $("guide").classList.add("gone");

export function download(data: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
