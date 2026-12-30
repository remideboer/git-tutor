// Runs inside the lesson panel. Shows ready-made HTML and passes clicks to the extension.
import { COLOUR_NAMES, parseColour, readable, toHex, type Look, type Rgb } from "../core/colours.ts";
declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const api = acquireVsCodeApi();
const app = document.getElementById("app")!;
const live = document.getElementById("status")!;
let shown: string | undefined;

document.addEventListener("click", (event) => {
  const target = (event.target as Element).closest<HTMLElement>("[data-action]");
  if (target) api.postMessage(JSON.parse(target.dataset["action"]!));
});

document.addEventListener("change", (event) => {
  const field = event.target as HTMLInputElement;
  if (field.dataset["colour"]) api.postMessage({ type: "colour", name: field.dataset["colour"], value: field.value });
});

let look: Look | undefined;

/** Sets the colours for the current theme of VS Code, on the real background, and says which ones had to change. */
function applyLook(): void {
  if (!look) return;
  const { body } = document;
  document.documentElement.dataset["look"] = look.theme.id;
  const style = getComputedStyle(body), has = (name: string) => body.classList.contains(name);
  const light = has("vscode-light") || has("vscode-high-contrast-light"), high = has("vscode-high-contrast") || has("vscode-high-contrast-light");
  const page = parseColour(style.getPropertyValue("--vscode-editor-background")) ?? (light ? [255, 255, 255] : [30, 30, 30]) as Rgb;
  const box = parseColour(style.getPropertyValue("--vscode-textBlockQuote-background"), page) ?? page;
  const tint = (parseFloat(style.getPropertyValue("--tint")) || 0) / 100;
  // The task box has a tint of the accent colour.
  const accent = parseColour(style.getPropertyValue("--vscode-focusBorder"), page) ?? page;
  const task = accent.map((c, i) => Math.round(c * tint + page[i]! * (1 - tint))) as Rgb;
  for (const name of COLOUR_NAMES) {
    const wanted = look.own[name] ?? look.theme[light ? "light" : "dark"][name];
    const shown = toHex(readable(parseColour(wanted)!, [page, box, task], tint, high ? 7 : 4.5));
    body.style.setProperty(`--${name}`, shown);
    const field = document.getElementById(`colour-${name}`) as HTMLInputElement | null;
    if (field) field.value = wanted;
    const note = document.querySelector<HTMLElement>(`[data-adjusted="${name}"]`);
    if (note) note.hidden = !look.own[name] || shown === wanted.toLowerCase();
  }
}
// VS Code changes the class of the body when the student chooses another VS Code theme.
new MutationObserver(applyLook).observe(document.body, { attributeFilter: ["class"] });

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const reply = document.getElementById("reply") as HTMLTextAreaElement | null;
  if (reply?.value.trim()) api.postMessage({ type: "say", text: reply.value });
});

window.addEventListener("message", ({ data }: MessageEvent<{ html: string; announce: string; look?: Look }>) => {
  const active = document.activeElement?.id;
  const draft = (document.getElementById("reply") as HTMLTextAreaElement | null)?.value;
  const open = [...app.querySelectorAll("details")].map((d) => d.open);
  app.innerHTML = data.html;
  look = data.look ?? look;
  applyLook();

  const next = app.querySelector<HTMLElement>("[data-screen]")?.dataset["screen"];
  const changed = shown !== undefined && next !== shown;
  if (!changed) {
    // Same screen: keep what the student opened, typed and focused.
    app.querySelectorAll("details").forEach((d, i) => { d.open = open[i] ?? false; });
    const reply = document.getElementById("reply") as HTMLTextAreaElement | null;
    if (reply && draft) reply.value = draft;
    if (active) document.getElementById(active)?.focus({ preventScroll: true });
  } else if (document.hasFocus()) {
    // New screen: start at the title. Focus stays in the terminal when the student works there.
    document.getElementById("title")?.focus({ preventScroll: true });
  }
  if (changed) window.scrollTo(0, 0);
  shown = next;
  live.textContent = "";
  setTimeout(() => { live.textContent = data.announce; }, 100);
});

api.postMessage({ type: "ready" });
