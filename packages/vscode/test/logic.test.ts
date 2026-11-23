import test from "node:test";
import assert from "node:assert/strict";
import { describeSend, functionAtLine, forgeTestPrompt, addressAt, statusText, SNIPPETS } from "../src/logic";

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
  assert.match(p.summary, /^Send [\d,]+ characters from A\.sol \(selection\) to Gully AI\?/);
  assert.match(p.summary, /Removed before sending/);
  assert.doesNotMatch(JSON.stringify(p.input), /supersecret|abab/);
  const big = describeSend({ question: "q", context: [{ label: "big", body: "x".repeat(100_000) }] });
  assert.ok(big.chars <= 16_010);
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

test("status chip text and snippets", () => {
  assert.equal(statusText(null, false), "Gully ID | Sign in");
  assert.equal(statusText(1200, true), "Gully ID | 1,200 credits");
  assert.ok(SNIPPETS.every((s) => !/0x[0-9a-f]{40}/i.test(s.body)), "snippets must not hard-code addresses");
  assert.ok(SNIPPETS.some((s) => /gullyrpc\.xyz\/gullychain\/evm/.test(s.body)));
});
