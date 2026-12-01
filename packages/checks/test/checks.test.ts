import test from "node:test";
import assert from "node:assert/strict";
import { runChecks, parseConfig, renderMarkdown, toSarif, validateSafeBatch, checkAirdropCsv, payTimestampedSignature, verifyPayTimestamped, buildPayDelivery, sendLocalWebhook, startLocalReceiver, swoopPostbackSignature, verifySwoopPostback, SNIPPETS, snippetsFor, MODULES, MODULE_INFO, HOOK_FLAG_BIT, type SourceFile } from "../src";

const f = (path: string, text: string): SourceFile => ({ path, text });
const rules = (files: SourceFile[], modules?: any) => runChecks(files, { modules }).map((x) => x.rule);
const KEY = "0x" + "ab".repeat(32);

test("every module has info text with a 'never' line; snippets cover the module list and hold no real address", () => {
  for (const m of MODULES) assert.ok(MODULE_INFO[m].does && MODULE_INFO[m].never, m);
  for (const m of ["core", "swoop", "rpc", "pay", "id", "kre8", "multisig"]) assert.ok(snippetsFor(m).length > 0, m);
  // current facts: no retired hosts, names or versions in any snippet
  const all = JSON.stringify(snippetsFor());
  assert.doesNotMatch(all, /DeepCore|glUSD|GullyAI|gullychain\.xyz\/portal|\/\/rpc\.gullychain\.xyz|\/\/bridge\.gullychain\.xyz|app\.kre8\.fun|t\/1\.0\.0\.js|sdk\/v1\.7/);
  assert.match(all, /oracle-read-viem/);
  assert.ok(SNIPPETS.every((s) => !/0x(?!0{40})[0-9a-f]{40}/i.test(s.body)));
  assert.ok(SNIPPETS.every((s) => !/\b(sk|gk)_[A-Za-z0-9]{20,}/.test(s.body)));
});

test("config: opt-in only, unknown modules dropped, bad JSON = off", () => {
  assert.equal(parseConfig(null).enabled, false);
  assert.equal(parseConfig("nope").enabled, false);
  assert.equal(parseConfig('{"enabled":true,"modules":["core","bogus"]}').modules.join(), "core");
  assert.equal(parseConfig('{"enabled":true}').modules.length, MODULES.length);
  assert.equal(parseConfig('{"enabled":"yes"}').enabled, false);
});

test("secrets module reports the place and never the value", () => {
  const src = `const k = "${KEY}";\nPRIVATE_KEY=hunter2hunter2\nconst h = "Bearer abcdefghijklmnopqrstuvwxyz0123";\n`;
  const fs = runChecks([f("a.ts", src)], { modules: ["secrets"] });
  assert.ok(fs.length >= 3);
  const all = JSON.stringify(fs) + renderMarkdown(fs) + JSON.stringify(toSarif(fs));
  assert.doesNotMatch(all, /abab|hunter2|abcdefghijklmnop/);
  assert.equal(runChecks([f(".env.example", "PRIVATE_KEY=changeme_please")], { modules: ["secrets"] }).length, 0);
  assert.equal(runChecks([f("a.ts", `const k = "${KEY}"; // gully-allow`)], { modules: ["secrets"] }).length, 0);
});

test("core: fee above cap, hook bitmap mismatches, return-delta, hard-coded address, no simulate", () => {
  const sol = `contract H is CLBaseHook {\n  uint16 public constant FEE_BPS = 55;\n  function getHooksRegistrationBitmap() external pure override returns (uint16) {\n    return _hooksRegistrationBitmapFrom(Permissions({ beforeSwap: true, afterSwap: true, afterSwapReturnDelta: true, bogus: true }));\n  }\n  function afterSwap(address a) external {}\n  function beforeAddLiquidity(address a) external {}\n}`;
  const r = rules([f("H.sol", sol)], ["core"]);
  for (const id of ["core.fee-above-cap", "core.hook-flag-no-function", "core.hook-return-delta", "core.hook-unknown-flag", "core.hook-function-not-registered"]) assert.ok(r.includes(id), id);
  assert.equal(HOOK_FLAG_BIT.afterSwap, 7); // 0x0080, as the Swoop conversion hook
  const ok = rules([f("H.sol", "contract H { uint16 public constant FEE_BPS = 30; }")], ["core"]);
  assert.equal(ok.includes("core.fee-above-cap"), false);
  const ts = `const feeBps = 30;\nconst pool = "0x${"1".repeat(40)}";\nawait walletClient.writeContract(req);`;
  const t = rules([f("src/app.ts", ts)], ["core"]);
  assert.deepEqual(["core.fee-hardcoded", "core.hardcoded-address", "core.no-simulate"].every((x) => t.includes(x)), true);
  assert.equal(rules([f("test/app.test.ts", ts)], ["core"]).includes("core.hardcoded-address"), false);
});

test("swoop: tag pinning, SRI, deny pages, CSP, sandbox, utm, link preview, postback handling", () => {
  const html = `<html><head><meta http-equiv="Content-Security-Policy" content="script-src 'self'; frame-src 'self'"></head><body>\n<script src="https://swoopads.xyz/t.js" async></script>\n<iframe src="https://swoopads.xyz/widget/unit" sandbox="allow-scripts allow-same-origin"></iframe>\n<a href="https://swoopads.xyz/advertise">Advertise</a></body></html>`;
  const r = rules([f("site/index.html", html)], ["swoop"]);
  for (const id of ["swoop.tag-unpinned", "swoop.tag-no-sri", "swoop.csp-script", "swoop.sandbox-too-open", "swoop.link-no-utm", "swoop.link-preview"]) assert.ok(r.includes(id), id);
  assert.ok(rules([f("pages/checkout/index.html", html)], ["swoop"]).includes("swoop.deny-page"));
  const good = `<script src="https://swoopads.xyz/t/1.1.0.js" integrity="sha384-abc" crossorigin="anonymous" async></script>`;
  assert.equal(rules([f("pages/home.html", good)], ["swoop"]).filter((x) => x !== "swoop.link-preview").length, 0);
  const bad = `app.post("/pa", (req,res)=>{ const s = req.headers["x-gully-signature"]; if (s === mac) ok(); });`;
  const b = rules([f("hook.ts", bad)], ["swoop"]);
  assert.ok(b.includes("swoop.postback-unsafe-compare") && b.includes("swoop.postback-no-replay-check"));
});

test("rpc: key in URL, null required args, getLogs null filter; keyless URL is fine", () => {
  const key = "a1b2c3d4e5f6a7b8c9d0e1f2";
  const src = `const u = "https://rpc.gullyrpc.xyz/${key}/evm/485590";\nconst ok = "https://rpc.gullyrpc.xyz/gullychain/evm/485590";\nrpc({ "method": "eth_getBalance", "params": [null, "latest"] });\nclient.getBalance(undefined);\nclient.getLogs({ address: undefined, fromBlock: 1n });`;
  const fs = runChecks([f("a.ts", src)], { modules: ["rpc"] });
  const ids = fs.map((x) => x.rule);
  for (const id of ["rpc.key-in-url", "rpc.null-required-arg", "rpc.logs-null-filter"]) assert.ok(ids.includes(id), id);
  assert.doesNotMatch(JSON.stringify(fs), /a1b2c3d4e5f6/);
  assert.equal(fs.filter((x) => x.rule === "rpc.key-in-url").length, 1);
});

test("pay: missing verification, unsafe compare, no timestamp, raw body, dedupe; a correct handler is quiet", () => {
  assert.ok(rules([f("h.ts", `app.post("/webhooks/gullypay", (req,res)=>{ fulfil(req.body); })`)], ["pay"]).includes("pay.webhook-no-verify"));
  const weak = `app.post("/webhooks/gullypay", (req,res)=>{ const s = req.headers["x-gullypay-signature"]; const e = crypto.createHmac("sha256", k).update(JSON.stringify(req.body)).digest("hex"); if (s === e) ok(); });`;
  const w = rules([f("h.ts", weak)], ["pay"]);
  for (const id of ["pay.compare-unsafe", "pay.no-timestamp", "pay.parsed-body-hmac"]) assert.ok(w.includes(id), id);
  const snip = SNIPPETS.find((s) => s.id === "pay-webhook-express")!.body;
  assert.deepEqual(rules([f("h.ts", snip)], ["pay"]), []);
  const py = SNIPPETS.find((s) => s.id === "pay-webhook-python")!.body;
  assert.equal(rules([f("h.py", py)], ["pay"]).includes("pay.webhook-no-verify"), false);
});

test("id: floating SDK, redirect URIs, CSP", () => {
  const html = `<meta http-equiv="Content-Security-Policy" content="script-src 'self'"><script src="https://gullyid.xyz/sdk/v1.js"></script>`;
  const r = rules([f("i.html", html), f("c.ts", `const redirect_uri = "http://app.example.com/cb"; const r2 = { redirectUri: "https://*.x.com" }; redirect_uri: "https://*.x.com"`)], ["id"]);
  for (const id of ["id.sdk-floating", "id.csp", "id.redirect-http", "id.redirect-wildcard"]) assert.ok(r.includes(id), id);
  assert.equal(rules([f("i.html", `<script src="https://gullyid.xyz/sdk/v1.10.0.js"></script>`)], ["id"]).length, 0);
  assert.equal(rules([f("c.ts", `const redirect_uri = "http://localhost:3000/cb"`)], ["id"]).length, 0);
});

test("web: third-party script without integrity", () => {
  assert.deepEqual(rules([f("a.html", `<script src="https://cdn.example.com/x.js"></script><script src="https://cdn.example.com/y.js" integrity="sha384-a"></script><script src="/local.js"></script>`)], ["web"]), ["web.script-no-sri"]);
});

test("multisig batch validator", () => {
  const good = { version: "1.0", chainId: "485590", meta: { name: "n" }, transactions: [{ to: "0x" + "1".repeat(40), value: "0", data: "0xa9059cbb" + "0".repeat(128) }] };
  assert.equal(validateSafeBatch(JSON.stringify(good)).ok, true);
  const bad = { chainId: 485590, transactions: [{ to: "0x123", value: 1, data: "0xabc" }, { to: "0x" + "0".repeat(40), value: "0", data: "0xf2fde38b" + "0".repeat(64) }, { to: "0x" + "2".repeat(40), value: "0", data: null }] };
  const r = validateSafeBatch(JSON.stringify(bad));
  assert.equal(r.ok, false);
  const msgs = r.issues.map((i) => i.message).join("\n");
  for (const m of [/decimal string/, /42 characters/, /whole bytes/, /zero address/, /transferOwnership/, /does nothing/]) assert.match(msgs, m);
  assert.equal(validateSafeBatch("{").ok, false);
  assert.equal(validateSafeBatch(JSON.stringify({ ...good, chainId: "1" })).issues[0]!.severity, "attention");
  assert.ok(rules([f("batch.json", JSON.stringify(bad))], ["multisig"]).includes("multisig.batch"));
});

test("airdrop CSV: exact amounts, duplicates, zero, limit 500, header", () => {
  const a = "0x" + "1".repeat(40), b = "0x" + "2".repeat(40);
  const ok = checkAirdropCsv(`address,amount\n${a},1.5\n${b},2\n# note\n`, { decimals: 18 });
  assert.equal(ok.ok, true);
  assert.equal(ok.totalBaseUnits, 3_500_000_000_000_000_000n);
  const bad = checkAirdropCsv(`${a},1,5\n${a},1e3\n0x12,1\n${b},0\n${b},1.0000000000000000001\n`, { decimals: 18 });
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.length >= 4);
  const big = Array.from({ length: 501 }, (_, i) => `0x${(i + 1).toString(16).padStart(40, "0")},1`).join("\n");
  assert.match(checkAirdropCsv(big).issues.map((i) => i.message).join(), /over the 500 limit/);
  assert.equal(checkAirdropCsv(big.split("\n").slice(0, 500).join("\n")).ok, true);
  assert.equal(checkAirdropCsv("").ok, false);
});

test("pay signing helpers match the documented format and refuse stale, forged and malformed", () => {
  const body = '{"id":"e1","type":"checkout.session.completed"}';
  const t = 1_800_000_000;
  const h = payTimestampedSignature("whsec_test_only", body, t);
  assert.match(h, /^t=1800000000,v1=[0-9a-f]{64}$/);
  assert.equal(verifyPayTimestamped(h, body, "whsec_test_only", t + 10).ok, true);
  assert.equal(verifyPayTimestamped(h, body, "whsec_test_only", t + 301).reason, "timestamp outside the 5 minute window");
  assert.equal(verifyPayTimestamped(h, body + " ", "whsec_test_only", t).reason, "signature mismatch");
  assert.equal(verifyPayTimestamped("garbage", body, "x", t).reason, "malformed header");
  assert.equal(verifyPayTimestamped(undefined, body, "x", t).ok, false);
  const d = buildPayDelivery("whsec_test_only", { id: "e2", type: "payment.succeeded", data: {} });
  assert.equal(verifyPayTimestamped(d.headers["x-gullypay-timestamped-signature"], d.body, "whsec_test_only").ok, true);
});

test("local webhook tester: only localhost, receiver verifies a real POST end to end", async () => {
  await assert.rejects(sendLocalWebhook("https://example.com/hook", "s"), /only posts to localhost/);
  const seen: any[] = [];
  const srv = await startLocalReceiver("whsec_test_only", (r) => seen.push(r));
  try {
    const ok = await sendLocalWebhook(`http://127.0.0.1:${srv.port}/hook`, "whsec_test_only");
    assert.equal(ok.status, 200);
    const bad = await sendLocalWebhook(`http://127.0.0.1:${srv.port}/hook`, "wrong_secret");
    assert.equal(bad.status, 400);
    assert.deepEqual(seen.map((s) => s.ok), [true, false]);
    assert.equal(seen[0].type, "checkout.session.completed");
  } finally {
    srv.close();
  }
});

test("swoop postback signature: sign, verify, replay, stale", () => {
  const body = '{"event":"completion"}';
  const t = 1_800_000_000;
  const sig = swoopPostbackSignature("s3cret", t, "n1", body);
  const seen = new Set<string>();
  assert.equal(verifySwoopPostback({ signature: sig, timestamp: String(t), nonce: "n1" }, body, "s3cret", t + 5, seen).ok, true);
  assert.equal(verifySwoopPostback({ signature: sig, timestamp: String(t), nonce: "n1" }, body, "s3cret", t + 5, seen).reason, "nonce already used");
  assert.equal(verifySwoopPostback({ signature: sig, timestamp: String(t), nonce: "n2" }, body, "s3cret", t + 5).reason, "signature mismatch");
  assert.equal(verifySwoopPostback({ signature: sig, timestamp: String(t), nonce: "n1" }, body, "s3cret", t + 400).reason, "timestamp outside 300 s");
});

test("SARIF and markdown: valid shape, never 'error', softened wording, ignore globs, size limits", () => {
  const files = [f("src/a.ts", `<script src="https://cdn.x.com/a.js"></script>`.replace(/^/, "")), f("big.html", "x".repeat(500_000)), f("node_modules/x/a.html", `<script src="https://cdn.x.com/a.js"></script>`), f("docs/a.html", `<script src="https://cdn.x.com/a.js"></script>`)];
  const fs = runChecks([...files, f("page.html", `<script src="https://cdn.x.com/a.js"></script>`)], { modules: ["web"] } as any);
  assert.deepEqual([...new Set(fs.map((x) => x.path))], ["page.html", "docs/a.html", "src/a.ts"].sort((a, b) => a.localeCompare(b)));
  assert.equal(runChecks(files, { modules: ["web"], ignore: ["docs", "*.ts"] }).length, 0);
  const s: any = toSarif(fs);
  assert.equal(s.version, "2.1.0");
  assert.ok(s.runs[0].results.every((r: any) => r.level === "warning" || r.level === "note"));
  assert.ok(s.runs[0].results[0].locations[0].physicalLocation.region.startLine >= 1);
  const md = renderMarkdown(fs);
  assert.match(md, /not an audit/);
  assert.doesNotMatch(md, /\bis safe\b/);
});
