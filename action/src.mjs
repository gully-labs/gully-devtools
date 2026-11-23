// Entry for the Gully check Action. Offline: reads files, writes SARIF + the job summary. No network, no tokens used.
import fs from "node:fs";
import { collectFiles, runChecks, renderMarkdown, toSarif, summarize, MODULES } from "../packages/checks/dist/src/index.js";

const mods = (process.env.GULLY_MODULES || "").split(",").map((s) => s.trim()).filter(Boolean);
const bad = mods.filter((m) => !MODULES.includes(m));
if (bad.length) {
  console.error(`Unknown module(s): ${bad.join(", ")}. Known: ${MODULES.join(", ")}`);
  process.exit(2);
}
const root = process.env.GULLY_PATH || ".";
const files = collectFiles(root);
const findings = runChecks(files, { modules: mods.length ? mods : undefined });
const sum = summarize(findings);
fs.writeFileSync(process.env.GULLY_SARIF || "gully-check.sarif", JSON.stringify(toSarif(findings), null, 2));
const md = renderMarkdown(findings, { title: "Gully check", modules: mods.length ? mods : undefined });
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `total=${sum.total}\n`);
console.log(`gully-check: ${sum.total} finding(s) (${sum.lookClosely} look closely, ${sum.attention} worth a check, ${sum.info} notes) in ${files.length} files`);
for (const f of findings.slice(0, 50)) console.log(`${f.severity === "info" ? "::notice" : "::warning"} file=${f.path},line=${Math.max(1, f.line)}::${f.title}`);
const failOn = process.env.GULLY_FAIL_ON || "never";
process.exit((failOn === "look-closely" && sum.lookClosely > 0) || (failOn === "attention" && sum.lookClosely + sum.attention > 0) ? 1 : 0);
