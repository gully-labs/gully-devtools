import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { buildQuestion, MAX_QUESTION } from "@gullylabs/devtools-core";
import { describeSend, functionAtLine, forgeTestPrompt, addressAt, explainSelectionPrompt } from "../src/logic";

const SRC = `pragma solidity ^0.8.20;
contract Vault {
  uint256 public total;
  function deposit(uint256 amount) external {
    total += amount;
  }
  function withdraw(uint256 amount) external {
    require(amount <= total, "low");
    total -= amount;
  }
}`;

test("describeSend lists exactly what leaves, removes secrets and caps size", () => {
  const key = "0x" + "ab".repeat(32);
  const p = describeSend({ question: "why?", context: [{ label: "A.sol (selection)", body: `PRIVATE_KEY=supersecret\nconst k = "${key}";\ncontract A {}` }] });
  assert.match(p.summary, /^Send [\d,]+ characters from A\.sol \(selection\) to Zayden\?/);
  assert.match(p.summary, /Removed before sending/);
  assert.doesNotMatch(JSON.stringify(p.input), /supersecret|abab/);
  const big = describeSend({ question: "q", context: [{ label: "big", body: "x".repeat(100_000) }] });
  assert.match(big.summary, /only its first part goes/);
  assert.ok(buildQuestion(big.input).length <= MAX_QUESTION, String(buildQuestion(big.input).length));
  const long = describeSend(explainSelectionPrompt("y".repeat(5000), "contracts/some/deep/path/Vault.sol"));
  assert.ok(buildQuestion(long.input).length <= MAX_QUESTION);
  assert.doesNotMatch(p.summary, /first part/);
  assert.equal(describeSend({ question: "q", context: [] }).labels.length, 0);
});

test("functionAtLine finds the function under the cursor and nothing outside", () => {
  assert.equal(functionAtLine(SRC, 4)!.name, "deposit");
  assert.equal(functionAtLine(SRC, 8)!.name, "withdraw");
  assert.equal(functionAtLine(SRC, 2), null);
  assert.match(functionAtLine(SRC, 7)!.text, /require\(amount <= total/);
});

test("forge test prompt carries the draft-not-audited line and only the function", () => {
  const p = forgeTestPrompt(functionAtLine(SRC, 4)!, "src/Vault.sol");
  assert.match(p.question, /not audited/);
  assert.equal(p.context.length, 1);
  assert.doesNotMatch(p.context[0]!.body, /withdraw/);
});

test("addressAt only matches inside the address", () => {
  const line = "address constant T = 0x00000000000000000000000000000000000a11ce; // x";
  assert.equal(addressAt(line, 25), "0x00000000000000000000000000000000000a11ce");
  assert.equal(addressAt(line, 3), null);
});

test("the marks in the package are the Zayden kit files, byte for byte (kit zayden-a-2026-12-17)", () => {
  const KIT: Record<string, string> = {
    "zayden-mark-mono-white.svg": "29741fe98eb467e090acb71c7ebf9868e1c0d358568c3a93f3c14adb93ad9b1f", // logo/
    "zayden-mark-on-dark.svg": "b28700829f591299d007d0c44dea7bbba116a4d6f682453beb86f3455e84fd60", // logo/
    "zayden-mark-on-light.svg": "9273669752841d8a28be9bfa9013adcdbaf5a3b617366e3d928648b9eb96a6ef", // logo/
    "icon.png": "4ff09af93210e8e1bdc0c3a14b457f93137292281624b9d46a6544bb22b90ea5", // store/browser-extension/zayden-extension-128.png
  };
  const dir = path.resolve(__dirname, "../../media");
  for (const [f, sha] of Object.entries(KIT)) assert.equal(createHash("sha256").update(readFileSync(path.join(dir, f))).digest("hex"), sha, f);
  assert.deepEqual(readdirSync(dir).filter((f) => /\.(svg|png)$/.test(f)).sort(), Object.keys(KIT).sort());
});
