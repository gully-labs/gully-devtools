import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(__dirname, "../../../..");
const bundle = path.join(root, "action/dist/index.js");
const run = (env: Record<string, string>) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gc-"));
  const summary = path.join(tmp, "summary.md");
  const sarif = path.join(tmp, "out.sarif");
  const r = spawnSync(process.execPath, [bundle], { env: { PATH: process.env.PATH ?? "", GITHUB_STEP_SUMMARY: summary, GITHUB_OUTPUT: path.join(tmp, "out.txt"), GULLY_SARIF: sarif, ...env }, encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr, summary: fs.existsSync(summary) ? fs.readFileSync(summary, "utf8") : "", sarif: fs.existsSync(sarif) ? JSON.parse(fs.readFileSync(sarif, "utf8")) : null, outputs: fs.existsSync(path.join(tmp, "out.txt")) ? fs.readFileSync(path.join(tmp, "out.txt"), "utf8") : "" };
};

test("action: reports findings, writes SARIF + summary + output, exits 0 by default (never blocks)", { skip: !fs.existsSync(bundle) }, () => {
  const r = run({ GULLY_PATH: path.join(root, "action/fixtures/bad") });
  assert.equal(r.code, 0);
  assert.match(r.out, /7 finding/);
  assert.equal(r.sarif.version, "2.1.0");
  assert.ok(r.sarif.runs[0].results.length >= 5);
  assert.match(r.summary, /### Gully check/);
  assert.match(r.summary, /not an audit/);
  assert.match(r.outputs, /total=7/);
});

test("action: fail-on, module filter, clean folder, unknown module", { skip: !fs.existsSync(bundle) }, () => {
  const bad = path.join(root, "action/fixtures/bad");
  assert.equal(run({ GULLY_PATH: bad, GULLY_FAIL_ON: "look-closely" }).code, 1);
  assert.equal(run({ GULLY_PATH: bad, GULLY_FAIL_ON: "look-closely", GULLY_MODULES: "id" }).code, 0);
  const clean = run({ GULLY_PATH: path.join(root, "action/fixtures/clean"), GULLY_FAIL_ON: "attention" });
  assert.equal(clean.code, 0);
  assert.match(clean.summary, /No findings/);
  assert.equal(run({ GULLY_PATH: bad, GULLY_MODULES: "bogus" }).code, 2);
});

test("action makes no network calls: the bundle has no fetch/http client use", { skip: !fs.existsSync(bundle) }, () => {
  const src = fs.readFileSync(path.join(root, "action/src.mjs"), "utf8");
  assert.doesNotMatch(src, /fetch\(|https?\.request|node:http|node:net/);
});
