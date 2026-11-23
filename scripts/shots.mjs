// Real-browser screenshots with the laptop's Edge via playwright-core. Output: design/gully-devtools-2026-11-23
import { chromium } from "playwright-core";
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const out = path.resolve("../gully-protocol/design/gully-devtools-2026-11-23");
fs.mkdirSync(out, { recursive: true });
const ui = pathToFileURL(path.resolve("packages/desktop/ui/index.html")).href;
const tx = "0x" + "ab".repeat(32);
const browser = await chromium.launch({ channel: "msedge" });
const errors = [];
for (const theme of ["light", "dark"]) {
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${ui}?demo&theme=${theme}&explain=${tx}`);
    await page.fill("#q", "How do I read the Gully Core fees?");
    await page.click("#send");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (overflow) errors.push(`sideways scroll at ${w} ${theme}`);
    await page.screenshot({ path: path.join(out, `desktop-${theme}-${w}.png`) });
    await page.close();
  }
}
// VS Code chat view mock (same css/js as the extension webview) is checked by unit tests; the desktop web UI is shot above.
await browser.close();
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "shots ok, no console errors, no sideways scroll");
process.exit(errors.length ? 1 : 0);
