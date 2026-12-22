/* Owner rule 2026-12-08: the "not audited" wording about Gully's own contracts lives on ONE docs page per
   project. This repo holds no such page, so nothing it ships carries it. The lines about GENERATED code
   ("Generated code is a draft: it is not audited", the "Draft ... Not audited: review it" header the editor
   writes on a generated test, and the spec's name for them) are a different rule and are allowed. */
import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";

const root = path.resolve(__dirname, "../../../..");
const WORDING = /not audited|unaudited|not been audited|no external audit/i;
const ABOUT_GENERATED_CODE = [
  "Generated code is a draft: it is not audited",
  "Draft written by Zayden Dev Copilot. Not audited: review it",
  'generated tests carry "draft, not audited"',
];
const SKIP = new Set(["node_modules", ".git", "test", "target", "shots-tmp"]);

function walk(dir: string, rel = ""): string[] {
  const out: string[] = [];
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const r = rel ? `${rel}/${name}` : name;
    // build folders are not committed, except the two bundles that are
    if (name === "dist" && r !== "action/dist") continue;
    const full = path.join(dir, name);
    const st = fs.statSync(full);
    if (st.isDirectory()) out.push(...walk(full, r));
    else if (/\.(ts|tsx|js|mjs|cjs|json|md|txt|html|css|yml|yaml)$/.test(name) && name !== "package-lock.json") out.push(r);
  }
  return out;
}

test("audit wording about Gully's contracts is not in this repo; only the generated-code lines remain", () => {
  const files = walk(root);
  assert.ok(files.length > 40, `scanned ${files.length} files`);
  assert.ok(files.includes("packages/checks/src/snippets.ts"));
  const hits = files.filter((f) => {
    let text = fs.readFileSync(path.join(root, f), "utf8");
    for (const ok of ABOUT_GENERATED_CODE) text = text.split(ok).join("");
    return WORDING.test(text);
  });
  assert.deepEqual(hits, []);
});
