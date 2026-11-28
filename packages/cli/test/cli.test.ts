import test from "node:test";
import assert from "node:assert/strict";
import { run, parseArgs, type IO } from "../src/main";
import { FixtureClient, MemoryTokenStore, SAMPLE_TX, SAMPLE_CONTRACT, SAMPLE_TOKEN } from "@gullylabs/devtools-core";

function harness(stdin = "") {
  const out: string[] = [];
  const err: string[] = [];
  const ran: string[][] = [];
  const io: IO = { out: (s) => out.push(s), err: (s) => err.push(s), run: async (c, a) => (ran.push([c, ...a]), 0), readStdin: async () => stdin, isTTY: false };
  return { io, out, err, ran, deps: { client: new FixtureClient(), store: new MemoryTokenStore() } };
}
const resp = (b: unknown, status = 200) => (async () => new Response(JSON.stringify(b), { status })) as unknown as typeof fetch;

test("parseArgs handles flags and values", () => {
  assert.deepEqual(parseArgs(["token", "0x1", "--json", "--chain", "8453"]), { cmd: "token", rest: ["0x1"], flags: { json: true, chain: "8453" } });
});

test("chain, token, docs print pretty and JSON from fixtures", async () => {
  let h = harness();
  assert.equal(await run(["chain"], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /485590\s+Gully Chain Testnet\s+\(testnet\)/);
  h = harness();
  assert.equal(await run(["token", SAMPLE_TOKEN], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /SAMPLE.*\n.*\$10K MC.*\[Thin\]/);
  h = harness();
  assert.equal(await run(["docs", "fees", "--json"], h.io, h.deps), 0);
  assert.equal(JSON.parse(h.out.join("\n")).results[0].title, "Fees");
});

test("explain a tx without AI, and with AI failing gracefully", async () => {
  let h = harness();
  assert.equal(await run(["explain", SAMPLE_TX], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /transfer\(address,uint256\)/);
  assert.match(h.out.join("\n"), /not financial advice/);
  h = harness();
  assert.equal(await run(["explain", SAMPLE_CONTRACT, "--ai"], h.io, { ...h.deps, fetchImpl: resp({}, 500) }), 0);
  assert.match(h.out.join("\n"), /explanation not added/);
});

test("ask works, and signed-out maps to exit code 3 with a hint", async () => {
  let h = harness();
  assert.equal(await run(["ask", "what", "is", "core?"], h.io, { ...h.deps, fetchImpl: resp({ answer: "A launchpad core.", citations: [{ n: 1, title: "Docs", url: "https://docs.gullycore.xyz" }] }) }), 0);
  assert.match(h.out.join("\n"), /A launchpad core\.[\s\S]*\[1\] Docs/);
  h = harness();
  assert.equal(await run(["ask", "x"], h.io, { ...h.deps, fetchImpl: resp({}, 401) }), 3);
  assert.match(h.err.join("\n"), /gully login/);
  assert.equal(await run(["credits"], harness().io, harness().deps), 3);
});

test("login stores tokens, credits then reads them, logout clears", async () => {
  const h = harness();
  const seq = [{ device_code: "d", user_code: "WXYZ", verification_uri: "https://gullyid.xyz/device", expires_in: 600, interval: 1 }, { access_token: "T", expires_in: 3600 }, { sub: "s", parts: { paid: 500000, plan: 0, promo: 0 }, total: 500000 }];
  let i = 0;
  const f = (async () => new Response(JSON.stringify(seq[i++]))) as unknown as typeof fetch;
  const deps = { ...h.deps, fetchImpl: f, sleep: async () => {} };
  assert.equal(await run(["login"], h.io, deps), 0);
  assert.match(h.out.join("\n"), /code is WXYZ/);
  assert.equal(await run(["credits"], h.io, deps), 0);
  assert.match(h.out.join("\n"), /\$0\.50 in credits \(paid \$0\.50.*never expire/);
  assert.equal(await run(["logout"], h.io, deps), 0);
  assert.equal(await deps.store.load(), null);
});

test("init dry-run, real run, and unsafe folder names", async () => {
  let h = harness();
  assert.equal(await run(["init", "demo", "--dry-run"], h.io, h.deps), 0);
  assert.equal(h.out[0], "npx @gullylabs/create-core-app demo");
  h = harness();
  assert.equal(await run(["init", "demo"], h.io, h.deps), 0);
  assert.deepEqual(h.ran[0]!.slice(1), ["@gullylabs/create-core-app", "demo"]);
  h = harness();
  assert.equal(await run(["init", "x;rm -rf"], h.io, h.deps), 2);
  assert.equal(await run(["init", "../x"], harness().io, harness().deps), 2);
  assert.equal(h.ran.length, 0);
});

test("usage errors exit 2 and --help exits 0", async () => {
  assert.equal(await run([], harness().io, harness().deps), 2);
  assert.equal(await run(["--help"], harness().io, harness().deps), 0);
  assert.equal(await run(["nope"], harness().io, harness().deps), 2);
  assert.equal(await run(["token", "abc"], harness().io, harness().deps), 2);
  assert.equal(await run(["chain", "--chain", "x"], harness().io, harness().deps), 2);
});

test("grouped commands map to handlers; core passes through; doctor, completion, planned groups", async () => {
  let h = harness();
  assert.equal(await run(["ai", "ask", "hi"], h.io, { ...h.deps, fetchImpl: resp({ answer: "yo", citations: [] }) }), 0);
  assert.match(h.out.join("\n"), /yo/);
  h = harness();
  assert.equal(await run(["core", "fees", "--json"], h.io, h.deps), 0);
  assert.deepEqual(h.ran[0]!.slice(1), ["@gullylabs/core-cli", "fees", "--json"]);
  h = harness();
  assert.equal(await run(["doctor", "--offline"], h.io, h.deps), 1); // signed out
  assert.match(h.out.join("\n"), /Telemetry: off/);
  h = harness();
  assert.equal(await run(["completion", "pwsh"], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /Register-ArgumentCompleter/);
  assert.equal(await run(["completion", "zsh"], harness().io, harness().deps), 0);
  assert.equal(await run(["completion", "nope"], harness().io, harness().deps), 2);
  assert.equal(await run(["pay"], harness().io, harness().deps), 2);
  h = harness();
  assert.equal(await run(["mcp"], h.io, h.deps), 0);
  assert.deepEqual(h.ran[0]!.slice(1), ["-y", "@gullylabs/mcp"]);
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const tmpdir = () => fs.mkdtempSync(path.join(os.tmpdir(), "gcli-"));

test("check: findings, module filter, SARIF file, fail-on, bad module", async () => {
  const d = tmpdir();
  fs.writeFileSync(path.join(d, "a.html"), `<script src="https://cdn.example.com/a.js"></script>`);
  fs.writeFileSync(path.join(d, "h.ts"), `app.post("/webhooks/gullypay", (req,res)=>{ ok(req.body); })`);
  let h = harness();
  const sarif = path.join(d, "o.sarif");
  assert.equal(await run(["check", d, "--sarif", sarif], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /Gully Pay.*does not check a signature/s);
  assert.equal(JSON.parse(fs.readFileSync(sarif, "utf8")).version, "2.1.0");
  h = harness();
  assert.equal(await run(["check", d, "--modules", "web", "--json"], h.io, h.deps), 0);
  assert.equal(JSON.parse(h.out.join("\n")).summary.total, 1);
  assert.equal(await run(["check", d, "--modules", "pay", "--fail-on", "look-closely"], harness().io, harness().deps), 1);
  assert.equal(await run(["check", d, "--modules", "nope"], harness().io, harness().deps), 2);
  assert.equal(await run(["check", path.join(d, "missing")], harness().io, harness().deps), 2);
});

test("snippet, modules, airdrop check, multisig check", async () => {
  let h = harness();
  assert.equal(await run(["snippet", "rpc"], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /rpc\.gullyrpc\.xyz\/gullychain\/evm\/485590/);
  assert.equal(await run(["snippet", "nope"], harness().io, harness().deps), 2);
  h = harness();
  await run(["modules"], h.io, h.deps);
  assert.match(h.out.join("\n"), /never: Never sends a transaction/);
  const d = tmpdir();
  const a = "0x" + "1".repeat(40);
  fs.writeFileSync(path.join(d, "ok.csv"), `${a},1.5\n`);
  fs.writeFileSync(path.join(d, "bad.csv"), `${a},1\n${a},2\n`);
  assert.equal(await run(["airdrop", "check", path.join(d, "ok.csv")], harness().io, harness().deps), 0);
  h = harness();
  assert.equal(await run(["airdrop", "check", path.join(d, "bad.csv")], h.io, h.deps), 1);
  assert.match(h.out.join("\n"), /Duplicate of line 1/);
  fs.writeFileSync(path.join(d, "b.json"), JSON.stringify({ version: "1.0", chainId: "485590", meta: { name: "x" }, transactions: [{ to: a, value: "0", data: "0xa9059cbb" + "0".repeat(128) }] }));
  assert.equal(await run(["multisig", "check", path.join(d, "b.json")], harness().io, harness().deps), 0);
  assert.equal(await run(["airdrop"], harness().io, harness().deps), 2);
});

test("pay test-webhook posts a signed sample to a local handler only", async () => {
  const calls: any[] = [];
  const f = (async (url: string, init: any) => (calls.push({ url, init }), new Response("ok", { status: 200 }))) as unknown as typeof fetch;
  const h = harness();
  assert.equal(await run(["pay", "test-webhook", "http://127.0.0.1:3000/hook", "--secret", "whsec_test_only"], h.io, { ...h.deps, fetchImpl: f }), 0);
  assert.ok(calls[0].init.headers["x-gullypay-timestamped-signature"].startsWith("t="));
  assert.match(h.out.join("\n"), /accepted the signed sample/);
  assert.equal(await run(["pay", "test-webhook", "https://example.com/hook", "--secret", "s"], harness().io, { ...h.deps, fetchImpl: f }), 1);
  assert.equal(calls.length, 1);
});
