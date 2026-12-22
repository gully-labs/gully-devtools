// Runs every read command of the command line against the live services. Read-only. Not part of `npm test` (needs the network).
// usage: npm run live [-- path/to/gully.js]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';

const bin = path.resolve(process.argv[2] ?? 'packages/cli/out/gully.js');
const dir = mkdtempSync(path.join(tmpdir(), 'gully-live-'));
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const A = '0x' + '1'.repeat(40);
writeFileSync(path.join(dir, 'ok.csv'), `${A},1.5\n`);
writeFileSync(path.join(dir, 'batch.json'), JSON.stringify({ version: '1.0', chainId: '4663', meta: { name: 'x' }, transactions: [{ to: A, value: '1', data: '0x' }] }));
writeFileSync(path.join(dir, 'a.html'), '<script src="https://cdn.example.com/a.js"></script>');
writeFileSync(path.join(dir, 'V.sol'), 'pragma solidity ^0.8.20; contract V { function f(uint256 a) external {} }');
const rpc = async (id, method, params) => {
  for (let i = 0, last; ; i++) {
    const j = await fetch(`https://rpc.railhaus.xyz/open/evm/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).then((r) => r.json()).catch((e) => ({ error: e }));
    if (j.result) return j.result;
    last = j.error?.message ?? 'no result';
    if (i === 4) throw new Error(`${method} on ${id}: ${last}`);
    await new Promise((r) => setTimeout(r, 1500));
  }
};
const n = Number(await rpc(8453, 'eth_blockNumber', []));
const tx = (await rpc(8453, 'eth_getBlockByNumber', ['0x' + (n - 50).toString(16), false])).transactions.at(-1);

const secret = 'whsec_test_only';
const server = http.createServer((req, res) => {
  let b = '';
  req.on('data', (d) => (b += d)).on('end', () => {
    const p = Object.fromEntries(String(req.headers['x-gullypay-timestamped-signature']).split(',').map((x) => x.split('=')));
    res.writeHead(crypto.createHmac('sha256', secret).update(`${p.t}.${b}`).digest('hex') === p.v1 ? 200 : 400).end();
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

const run = (args, stdin) => new Promise((res) => {
  const p = spawn(process.execPath, [bin, ...args], { cwd: dir });
  let out = '';
  const t = setTimeout(() => p.kill(), 120_000);
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => { clearTimeout(t); res({ code, out }); });
  p.stdin.end(stdin ?? '');
});
const T = [
  [['--help'], 0, /gully ai explain|ai explain/], [['--version'], 0, /^\d+\.\d+\.\d+/],
  [['chain'], 0, /8453\s+Base\s+block \d+/], [['doctor'], 0, /OK\s+Zayden API: up/],
  [['ai', 'explain', tx], 0, /on Base/], [['ai', 'explain', USDC], 0, /token contract on Base/i],
  [['explain', '0x095ea7b3000000000000000000000000000000000022d473030f116ddee9f6b43ac78ba3' + 'f'.repeat(64), '--json'], 0, /Unlimited spending permission/],
  [['explain', '-'], 0, /contract V/, 'pragma solidity ^0.8.20; contract V { function f(uint256 a) external {} }'],
  [['token', USDC], 0, /USD Coin \(USDC\) on Base[\s\S]*Price: \$/], [['token', A], 1, /not a token/],
  [['token', '0x55d398326f99059fF775485246999027B3197955', '--chain', '56'], 0, /on BNB Chain/],
  [['docs', 'Gully Core fees'], 0, /https:\/\/docs\./], [['ai', 'ask', 'What is Oriden?'], 0, /https:\/\//],
  [['snippet', 'rpc'], 0, /rpc\.railhaus\.xyz\/open\/evm\/8453/], [['modules'], 0, /Railhaus/],
  [['check', '.', '--modules', 'web'], 0, /integrity/i], [['airdrop', 'check', 'ok.csv'], 0, /1 recipients/], [['multisig', 'check', 'batch.json'], 0, /1 transaction/],
  [['pay', 'test-webhook', `http://127.0.0.1:${server.address().port}/hook`, '--secret', secret], 0, /accepted the signed sample/],
  [['completion', 'pwsh'], 0, /Register-ArgumentCompleter/], [['init', 'demo', '--dry-run'], 0, /@gullycore\/create-app/],
  [['core', '--help'], 0, /gullycore/i], [['id', 'login'], 1, /not open yet/],
];
let bad = 0;
for (let i = 0; i < T.length; i += 4) {
  await Promise.all(T.slice(i, i + 4).map(async ([args, code, re, stdin]) => {
    const r = await run(args, stdin);
    const ok = r.code === code && re.test(r.out);
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} gully ${args.join(' ').slice(0, 90)}${ok ? '' : `\n     exit ${r.code}: ${r.out.slice(0, 500)}`}`);
  }));
}
server.close();
console.log(bad ? `${bad} failed` : `all ${T.length} passed`);
process.exit(bad ? 1 : 0);
