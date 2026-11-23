import test from "node:test";
import assert from "node:assert/strict";
import { checkAirdropCsv, validateSafeBatch } from "@gullylabs/devtools-checks";
import { moduleSetting, toDiagnosticSeverity, airdropReport, batchReport } from "../src/modules";

test("module setting falls back to all and drops unknown names", () => {
  assert.equal(moduleSetting(undefined).length, 8);
  assert.deepEqual(moduleSetting(["pay", "bogus"]), ["pay"]);
  assert.equal(moduleSetting(["bogus"]).length, 8);
});
test("diagnostics are never errors", () => {
  assert.deepEqual(["look-closely", "attention", "info"].map((s) => toDiagnosticSeverity(s as any)), [1, 1, 2]);
});
test("airdrop and batch reports read in plain words", () => {
  const a = "0x" + "1".repeat(40);
  assert.match(airdropReport(checkAirdropCsv(`${a},1\n${a},2`)), /Duplicate of line 1[\s\S]*Fix the lines above/);
  assert.match(batchReport(validateSafeBatch("{")), /Not valid JSON/);
});
