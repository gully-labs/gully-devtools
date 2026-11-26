// Desktop UI. Runs inside Tauri (clipboard and hotkey come from the Rust side) and in a plain browser for development.
// In a browser it uses the built-in sample data and says so ("Demo data").
import { explain } from "../../core/src/explain";
import { FixtureClient, DirectClient } from "../../core/src/clients";
import { ask, AskError } from "../../core/src/ask";
import { detect } from "../../core/src/detect";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tauri = (window as any).__TAURI__ as undefined | { event?: { listen: (n: string, cb: (e: { payload: unknown }) => void) => void }; core?: { invoke: (c: string, a?: unknown) => Promise<unknown> } };
const params = new URLSearchParams(location.search);
const demo = !tauri || params.has("demo");

function toast(msg: string) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  setTimeout(() => (t.hidden = true), 3500);
}

// theme: Light / Dark, remembered
const saved = localStorage.getItem("gully-theme");
document.documentElement.dataset.theme = params.get("theme") ?? saved ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const syncMark = () => ($<HTMLImageElement>("mark").src = new URL(document.documentElement.dataset.theme === "dark" ? "mark-reversed.svg" : "mark-color.svg", location.href).href);
syncMark();
$("theme").addEventListener("click", () => {
  const n = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = n;
  localStorage.setItem("gully-theme", n);
  syncMark();
});
if (demo) $("demo").hidden = false;

const client = demo ? new FixtureClient() : new DirectClient();

async function explainText(text: string) {
  const d = detect(text);
  if (d.kind === "text") return toast("That is not a transaction, address, ABI or Solidity code.");
  const r = await explain(text, client);
  $("facts").textContent = [r.facts.title, ...r.facts.lines, ...r.facts.notes.map((n) => "note: " + n), "", "Information only, not financial advice or an audit."].join("\n");
}

async function explainClipboard() {
  try {
    const text = tauri?.core ? ((await tauri.core.invoke("read_clipboard")) as string) : await navigator.clipboard.readText();
    if (!text?.trim()) return toast("The clipboard is empty.");
    await explainText(text);
  } catch {
    toast("Could not read the clipboard. Allow access and try again.");
  }
}
$("clip").addEventListener("click", explainClipboard);
tauri?.event?.listen("explain-clipboard", () => void explainClipboard());
const sample = params.get("explain");
if (sample) void explainText(sample); // used for screenshots and demos

const log = $("log");
function add(role: string, text: string) {
  log.querySelector(".empty")?.remove();
  const m = document.createElement("div");
  m.className = "msg " + role;
  m.textContent = text; // never innerHTML: answers are untrusted text
  log.append(m);
}
async function send() {
  const q = $<HTMLTextAreaElement>("q");
  const v = q.value.trim();
  if (!v) return;
  add("user", v);
  q.value = "";
  if (demo && !params.has("live")) return add("bot", "Demo mode: no question was sent. In the installed app this goes to Zayden, the Gully AI assistant.");
  try {
    const r = await ask({ question: v });
    add("bot", r.answer + (r.citations.length ? "\n\n" + r.citations.map((c) => `[${c.n}] ${c.title} ${c.url}`).join("\n") : ""));
  } catch (e) {
    add("bot", e instanceof AskError ? `${e.message} ${e.hint ?? ""}` : "Something went wrong.");
  }
}
$("send").addEventListener("click", send);
