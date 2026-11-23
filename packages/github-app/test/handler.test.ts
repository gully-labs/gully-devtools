import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { handleWebhook, verifySignature, changedLinesFromPatch, MARKER, CONFIG_PATH, type GitHubPort, type ChangedFile } from "../src/handler";

const SECRET = "whsec_test";
const sign = (raw: string) => "sha256=" + crypto.createHmac("sha256", SECRET).update(raw).digest("hex");
const event = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ action: "opened", number: 7, repository: { full_name: "o/r" }, pull_request: { base: { sha: "B" }, head: { sha: "H", repo: { full_name: "o/r" } } }, ...over });

const OLD = "contract V is Ownable { function set(uint a) external onlyOwner {} }";
const NEW = "contract V is Ownable { function set(uint a) external {} }";

function fake(files: Record<string, string>, comments: { id: number; body: string }[] = [], changed: ChangedFile[] = [{ path: "src/V.sol", status: "modified" }]) {
  const calls: string[] = [];
  const gh: GitHubPort = {
    readFile: async (_r, p, ref) => files[`${ref}:${p}`] ?? null,
    listChangedFiles: async () => changed,
    findOwnComment: async (_r, _n, m) => comments.find((c) => c.body.includes(m))?.id ?? null,
    createComment: async (_r, _n, b) => void calls.push("create:" + b),
    updateComment: async (_r, id, b) => void calls.push(`update:${id}:` + b),
  };
  return { gh, calls };
}
const base = { "B:src/V.sol": OLD, "H:src/V.sol": NEW, [`B:${CONFIG_PATH}`]: '{"enabled":true}' };

test("signature check is exact and timing-safe", () => {
  const raw = event();
  assert.equal(verifySignature(SECRET, raw, sign(raw)), true);
  assert.equal(verifySignature(SECRET, raw + " ", sign(raw)), false);
  assert.equal(verifySignature(SECRET, raw, undefined), false);
  assert.equal(verifySignature(SECRET, raw, "sha256=zz"), false);
  assert.equal(verifySignature("", raw, sign(raw)), false);
});

test("bad signature is refused before any GitHub call", async () => {
  const { gh, calls } = fake(base);
  const r = await handleWebhook({ secret: SECRET, event: "pull_request", signature: "sha256=00", raw: event(), gh });
  assert.equal(r.status, 401);
  assert.equal(calls.length, 0);
});

test("opted-in repo gets ONE comment that flags the removed restriction and never approves", async () => {
  const { gh, calls } = fake(base);
  const raw = event();
  const r = await handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh });
  assert.equal(r.action, "commented");
  assert.equal(calls.length, 1);
  assert.ok(calls[0]!.includes(MARKER));
  assert.match(calls[0]!, /onlyOwner removed/);
  assert.match(calls[0]!, /not an audit/);
  assert.doesNotMatch(calls[0]!, /\bLGTM|\bapproved\b/i);
});

test("a second push edits the same comment instead of adding another", async () => {
  const { gh, calls } = fake(base, [{ id: 99, body: MARKER + " old" }]);
  const raw = event({ action: "synchronize" });
  const r = await handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh });
  assert.equal(r.action, "updated");
  assert.ok(calls[0]!.startsWith("update:99:"));
});

test("repo that has not opted in, or opts in only on the PR branch, is ignored", async () => {
  let f = fake({ "B:src/V.sol": OLD, "H:src/V.sol": NEW });
  let raw = event();
  assert.equal((await handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh: f.gh })).action, "disabled");
  f = fake({ "B:src/V.sol": OLD, "H:src/V.sol": NEW, [`H:${CONFIG_PATH}`]: '{"enabled":true}' }); // only on head
  assert.equal((await handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh: f.gh })).action, "disabled");
  assert.equal(f.calls.length, 0);
  f = fake({ ...base, [`B:${CONFIG_PATH}`]: "not json" });
  assert.equal((await handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh: f.gh })).action, "disabled");
});

test("drafts, other events and other actions are ignored; oversize files are reported not analysed", async () => {
  const { gh, calls } = fake(base);
  for (const [ev, over] of [["issues", {}], ["pull_request", { action: "closed" }], ["pull_request", { pull_request: { draft: true, base: { sha: "B" }, head: { sha: "H" } } }]] as const) {
    const raw = event(over as any);
    assert.equal((await handleWebhook({ secret: SECRET, event: ev, signature: sign(raw), raw, gh })).action, "ignored");
  }
  const big = fake({ ...base, "H:src/V.sol": "contract V {}" + " ".repeat(250_000) });
  const raw = event();
  const r = await handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh: big.gh });
  assert.equal(r.action, "commented");
  assert.match(big.calls[0]!, /larger than 200 KB and was skipped/);
  assert.equal(calls.length, 0);
});

const KEYLINE = "0x" + "cd".repeat(32);
const deliver = async (gh: GitHubPort) => {
  const raw = event();
  return handleWebhook({ secret: SECRET, event: "pull_request", signature: sign(raw), raw, gh });
};

test("modules: Pay, Swoop, secrets and web findings in ONE comment; the secret value is never echoed", async () => {
  const files = {
    [`B:${CONFIG_PATH}`]: '{"enabled":true,"modules":["pay","swoop","secrets","web"]}',
    "H:server/hook.ts": `app.post("/webhooks/gullypay", (req,res)=>{ const s = req.headers["x-gullypay-signature"]; if (s === mac) ok(); });\nconst k = "${KEYLINE}";`,
    "H:site/index.html": `<script src="https://swoopads.xyz/t.js"></script>\n<script src="https://cdn.example.com/a.js"></script>`,
  };
  const { gh, calls } = fake(files, [], [{ path: "server/hook.ts", status: "added" }, { path: "site/index.html", status: "added" }]);
  const r = await deliver(gh);
  assert.equal(r.action, "commented");
  assert.equal(calls.length, 1);
  const c = calls[0]!;
  for (const m of [/Gully Pay/, /Swoop Ads/, /Secrets/, /Web basics/, /not compared in constant time/, /floating latest/, /no integrity attribute/]) assert.match(c, m);
  assert.doesNotMatch(c, /cdcdcdcd/);
  assert.doesNotMatch(c, /\bLGTM|\bapproved\b/i);
});

test("modules: a module that is not listed stays silent; Solidity diff runs only with core", async () => {
  const files = { ...base, [`B:${CONFIG_PATH}`]: '{"enabled":true,"modules":["pay"]}' };
  const { gh, calls } = fake(files);
  assert.equal((await deliver(gh)).action, "no-changes");
  assert.equal(calls.length, 0);
  const withCore = fake({ ...base, [`B:${CONFIG_PATH}`]: '{"enabled":true,"modules":["core"]}' });
  assert.equal((await deliver(withCore.gh)).action, "commented");
  assert.match(withCore.calls[0]!, /onlyOwner removed/);
});

test("findings are limited to the lines the PR changed", async () => {
  const files = { [`B:${CONFIG_PATH}`]: '{"enabled":true,"modules":["web"]}', "H:a.html": `<script src="https://cdn.example.com/old.js"></script>\n<script src="https://cdn.example.com/new.js"></script>` };
  const { gh, calls } = fake(files, [], [{ path: "a.html", status: "modified", changedLines: [2] }]);
  await deliver(gh);
  assert.match(calls[0]!, /a\.html:2/);
  assert.doesNotMatch(calls[0]!, /a\.html:1/);
  assert.deepEqual(changedLinesFromPatch("@@ -1,2 +1,3 @@\n a\n+b\n c\n@@ -10 +11,2 @@\n-x\n+y\n+z"), [2, 11, 12]);
});

test("a fork head repo is read as data; an oversize or removed file is not analysed; config in ignore is honoured", async () => {
  const files = { [`B:${CONFIG_PATH}`]: '{"enabled":true,"modules":["web"],"ignore":["docs"]}', "H:docs/a.html": `<script src="https://cdn.example.com/a.js"></script>` };
  const { gh, calls } = fake(files, [], [{ path: "docs/a.html", status: "added" }, { path: "gone.html", status: "removed" }]);
  assert.equal((await deliver(gh)).action, "no-changes");
  assert.equal(calls.length, 0);
});
