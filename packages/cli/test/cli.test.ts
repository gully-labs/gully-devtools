import test from "node:test";
import assert from "node:assert/strict";
import { run, parseArgs, resolveNpx, HELP, completion, type IO } from "../src/main";
import { SampleClient, MemoryTokenStore, LiveClient, SAMPLE_TX, SAMPLE_CONTRACT, SAMPLE_TOKEN } from "@gullylabs/devtools-core";

function harness(stdin = "") {
  const out: string[] = [];
  const err: string[] = [];
  const ran: string[][] = [];
  const io: IO = { out: (s) => out.push(s), err: (s) => err.push(s), run: async (c, a) => (ran.push([c, ...a]), 0), readStdin: async () => stdin, isTTY: false };
  return { io, out, err, ran, deps: { client: new SampleClient(), store: new MemoryTokenStore() } };
}
const resp = (b: unknown, status = 200) => (async () => new Response(JSON.stringify(b), { status })) as unknown as typeof fetch;

test("parseArgs handles flags and values", () => {
  assert.deepEqual(parseArgs(["token", "0x1", "--json", "--chain", "8453"]), { cmd: "token", rest: ["0x1"], flags: { json: true, chain: "8453" } });
});

test("chain and token print pretty and JSON; samples are labelled", async () => {
  let h = harness();
  assert.equal(await run(["chain"], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /^8453\s+Base/);
  h = harness();
  assert.equal(await run(["token", SAMPLE_TOKEN], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /Sample data, not a live read[\s\S]*Sample Token \(SAMPLE\) on Base[\s\S]*\$10K MC/);
  h = harness();
  assert.equal(await run(["token", SAMPLE_TOKEN, "--json"], h.io, h.deps), 0);
  assert.equal(JSON.parse(h.out.join("\n")).symbol, "SAMPLE");
});

test("docs asks for doc sections only", async () => {
  const h = harness();
  let body: any;
  const f = (async (_u: string, i: any) => ((body = JSON.parse(i.body)), new Response(JSON.stringify({ mode: "retrieval_only", answer: "x", citations: [{ n: 1, title: "Fees", section: "Swaps", url: "https://docs.gullycore.xyz/fees/" }] })))) as unknown as typeof fetch;
  assert.equal(await run(["docs", "fees"], h.io, { ...h.deps, fetchImpl: f }), 0);
  assert.equal(body.docsOnly, true);
  assert.match(h.out.join("\n"), /Fees: Swaps\n  https:\/\/docs\.gullycore\.xyz\/fees\//);
});

test("explain a transaction; plain text is a usage error; API errors are passed on", async () => {
  let h = harness();
  assert.equal(await run(["explain", SAMPLE_TX], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /Sample data[\s\S]*Not checked: Contract age[\s\S]*not financial advice/);
  assert.equal(await run(["explain", "hello"], harness().io, harness().deps), 2);
  h = harness();
  const client = new LiveClient({ fetchImpl: resp({ error: { code: "not_found", message: "No transaction with this hash." } }, 404) });
  assert.equal(await run(["explain", SAMPLE_CONTRACT], h.io, { ...h.deps, client }), 1);
  assert.match(h.err.join("\n"), /No transaction with this hash/);
});

test("a transaction is looked up on every chain unless --chain is given", async () => {
  const seen: any[] = [];
  const f = (async (_u: string, i: any) => (seen.push(JSON.parse(i.body)), new Response("{}", { status: 500 }))) as unknown as typeof fetch;
  const client = new LiveClient({ fetchImpl: f });
  await run(["explain", SAMPLE_TX], harness().io, { ...harness().deps, client });
  await run(["explain", SAMPLE_TX, "--chain", "56"], harness().io, { ...harness().deps, client });
  await run(["explain", SAMPLE_CONTRACT], harness().io, { ...harness().deps, client });
  assert.deepEqual(seen.map((b) => b.chainId), [undefined, 56, 8453]);
});

test("ask prints the answer with sources, and says when nothing was written", async () => {
  let h = harness();
  assert.equal(await run(["ask", "what", "is", "core?"], h.io, { ...h.deps, fetchImpl: resp({ mode: "answer", answer: "A launchpad core.", citations: [{ n: 1, title: "Docs", url: "https://docs.gullycore.xyz" }] }) }), 0);
  assert.match(h.out.join("\n"), /A launchpad core\.[\s\S]*\[1\] Docs/);
  h = harness();
  assert.equal(await run(["ask", "x?"], h.io, { ...h.deps, fetchImpl: resp({ mode: "retrieval_only", state: "signin_required", answer: "n\nsections", body: "sections", citations: [] }) }), 0);
  assert.match(h.out.join("\n"), /free written answers are used up[\s\S]*sections/);
});

test("sign-in says it is not open while Oriden refuses the client; it still works once it is", async () => {
  let h = harness();
  assert.equal(await run(["id", "login"], h.io, { ...h.deps, fetchImpl: resp({ error: "invalid_client" }, 401) }), 1);
  assert.match(h.err.join("\n"), /not open yet/);
  h = harness();
  const seq = [{ device_code: "d", user_code: "WXYZ", verification_uri: "https://oriden.xyz/device", expires_in: 600, interval: 1 }, { access_token: "T", expires_in: 3600 }];
  let i = 0;
  const f = (async () => new Response(JSON.stringify(seq[i++]))) as unknown as typeof fetch;
  const deps = { ...h.deps, fetchImpl: f, sleep: async () => {} };
  assert.equal(await run(["login"], h.io, deps), 0);
  assert.match(h.out.join("\n"), /code is WXYZ/);
  assert.equal(await run(["logout"], h.io, deps), 0);
  assert.equal(await deps.store.load(), null);
});

test("help and completions offer only what works: no sign-in, credits or swoop; Base is the default", () => {
  assert.match(HELP, /default 8453, Base/);
  assert.doesNotMatch(HELP + completion("bash"), /\blogin\b|\bcredits\b|^\s+swoop\s|planned|not built/m);
});

test("npx starts through node on Windows, where npx.cmd cannot be spawned", () => {
  const [file, args] = resolveNpx("npx", ["-y", "x"], "win32", "C:/node");
  assert.equal(file, process.execPath);
  assert.match(args[0]!, /npx-cli\.js$/);
  assert.deepEqual(args.slice(1), ["-y", "x"]);
  assert.deepEqual(resolveNpx("npx", ["x"], "linux"), ["npx", ["x"]]);
});

test("init dry-run, real run, and unsafe folder names", async () => {
  let h = harness();
  assert.equal(await run(["init", "demo", "--dry-run"], h.io, h.deps), 0);
  assert.equal(h.out[0], "npx -y @gullycore/create-app demo");
  h = harness();
  assert.equal(await run(["init", "demo"], h.io, h.deps), 0);
  assert.deepEqual(h.ran[0]!.slice(1), ["-y", "@gullycore/create-app", "demo"]);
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
  assert.deepEqual(h.ran[0]!.slice(1), ["-y", "@gullycore/cli", "fees", "--json"]);
  h = harness();
  assert.equal(await run(["doctor", "--offline"], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /Telemetry: off/);
  h = harness();
  assert.equal(await run(["completion", "pwsh"], h.io, h.deps), 0);
  assert.match(h.out.join("\n"), /Register-ArgumentCompleter/);
  assert.equal(await run(["completion", "zsh"], harness().io, harness().deps), 0);
  assert.equal(await run(["completion", "nope"], harness().io, harness().deps), 2);
  assert.equal(await run(["pay"], harness().io, harness().deps), 2);
  h = harness();
  assert.equal(await run(["mcp"], h.io, h.deps), 0);
  assert.deepEqual(h.ran[0]!.slice(1), ["-y", "@askzayden/mcp"]);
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
  assert.match(h.out.join("\n"), /Tendra.*does not check a signature/s);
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
  assert.match(h.out.join("\n"), /rpc\.railhaus\.xyz\/open\/evm\/8453/);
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
  fs.writeFileSync(path.join(d, "b.json"), JSON.stringify({ version: "1.0", chainId: "4663", meta: { name: "x" }, transactions: [{ to: a, value: "0", data: "0xa9059cbb" + "0".repeat(128) }] }));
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
