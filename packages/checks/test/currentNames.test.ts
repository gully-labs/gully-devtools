/* Blocking: no retired product name, host, package or chain in anything these tools ship or print (scripts/names-gate.mjs). */
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(__dirname, "../../../..");
const load = () => new Function("m", "return import(m)")(pathToFileURL(path.join(root, "scripts/names-gate.mjs")).href) as Promise<any>;

test("the repo carries only current names, live hosts and live chains", async () => {
  const { scanRepo } = await load();
  const { files, problems } = scanRepo(root);
  for (const f of ["packages/cli/src/main.ts", "packages/vscode/package.json", "packages/checks/src/snippets.ts", "README.md"]) assert.ok(files.includes(f), f);
  assert.deepEqual(problems, []);
});

test("the gate catches a retired name, host, chain, package and an unknown host", async () => {
  const { scan } = await load();
  for (const bad of ["Ask Gully AI", "Sign in with Gully ID", "https://verify.gullychain.xyz", "--chain 485590", "npx @gullylabs/core-cli", "https://rpc.railhaus.xyz/gullychain/evm/1"]) assert.equal(scan(bad).length > 0, true, bad);
  assert.equal(scan("https://nowhere.example.org/x", "a", { hosts: true }).length, 1);
  assert.deepEqual(scan("gully chain, Gully Core, X-GullyPay-Event-Id"), []);
});
