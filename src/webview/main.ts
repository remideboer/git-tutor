// Runs inside the lesson panel. Shows ready-made HTML and passes clicks to the extension.
export {};
declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

const api = acquireVsCodeApi();
const app = document.getElementById("app")!;
const live = document.getElementById("status")!;
let shown: string | undefined;

document.addEventListener("click", (event) => {
  const target = (event.target as Element).closest<HTMLElement>("[data-action]");
  if (target) api.postMessage(JSON.parse(target.dataset["action"]!));
});

document.addEventListener("submit", (event) => {
  event.preventDefault();
  const reply = document.getElementById("reply") as HTMLTextAreaElement | null;
  if (reply?.value.trim()) api.postMessage({ type: "say", text: reply.value });
});

window.addEventListener("message", ({ data }: MessageEvent<{ html: string; announce: string }>) => {
  const active = document.activeElement?.id;
  const draft = (document.getElementById("reply") as HTMLTextAreaElement | null)?.value;
  const open = [...app.querySelectorAll("details")].map((d) => d.open);
  app.innerHTML = data.html;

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
