import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { handleWebhook, verifySignature, MARKER, CONFIG_PATH, type GitHubPort } from "../src/handler";

const SECRET = "whsec_test";
const sign = (raw: string) => "sha256=" + crypto.createHmac("sha256", SECRET).update(raw).digest("hex");
const event = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ action: "opened", number: 7, repository: { full_name: "o/r" }, pull_request: { base: { sha: "B" }, head: { sha: "H", repo: { full_name: "o/r" } } }, ...over });

const OLD = "contract V is Ownable { function set(uint a) external onlyOwner {} }";
const NEW = "contract V is Ownable { function set(uint a) external {} }";

function fake(files: Record<string, string>, comments: { id: number; body: string }[] = []) {
  const calls: string[] = [];
  const gh: GitHubPort = {
    readFile: async (_r, p, ref) => files[`${ref}:${p}`] ?? null,
    listChangedSolidity: async () => [{ path: "src/V.sol", status: "modified" }],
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
