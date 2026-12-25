const panel = document.getElementById("result")!;
const text = document.getElementById("result-text")!;

export function showResult(t: string) {
  text.textContent = t || "(nothing recognized)";
  panel.hidden = false;
}

document.getElementById("close")!.onclick = () => (panel.hidden = true);
document.getElementById("copy")!.onclick = () => navigator.clipboard.writeText(text.textContent ?? "");
