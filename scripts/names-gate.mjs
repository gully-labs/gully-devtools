// Blocking: fails when a retired product name, host, package or chain is in anything this repo ships or tells people.
// Names follow the Gully Labs product registry (read 2026-12-22). When a product is renamed or retired, add it here.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

export const RETIRED = [
  [/Gully (AI|ID|Pay|RPC|Multisig|Chain|Studio|Oracle|Dev Copilot)\b/, 'retired product name'],
  [/GullyAI|GullyID|glUSD|DeepCore|HolderMaps/, 'retired product name'],
  [/\b(gullyai|gullychain|gullyid|gullypay|gullyrpc|gullymultisig|gullyscan|gullystudio|holdermaps)\.xyz/i, 'retired host'],
  [/\b(testnet|dev)\.kre8\.fun|credits\.gullylabs\.xyz|api\.gullylabs\.xyz\/api\/ask/i, 'host that is not live'],
  [/485590|0x768d6/i, 'retired chain'],
  [/rpc\.[a-z]+\.xyz\/gullychain\b/i, 'retired RPC path'],
  [/@gullylabs\/(core-(cli|sdk|connect|widgets)|create-core-app|mcp|id|pay|wallet)\b/, 'package that moved or is not on npm'],
];
// Hosts shipped code may name. A new host is added here only after it answered live.
export const HOSTS = new Set([
  'api.askzayden.xyz', 'askzayden.xyz', 'docs.askzayden.xyz', 'mcp.askzayden.xyz', 'oriden.xyz', 'docs.oriden.xyz', 'rpc.railhaus.xyz', 'api.railhaus.xyz', 'docs.railhaus.xyz',
  'gullycore.xyz', 'docs.gullycore.xyz', 'swoopads.xyz', 'docs.swoopads.xyz', 'docs.tendrahq.xyz', 'app.kre8.fun', 'docs.kre8.fun', 'docs.morionhq.xyz', 'docs.cairnfeeds.xyz', 'basescan.org',
  'gullylabs.xyz', 'github.com', 'json.schemastore.org', 'schema.tauri.app', 'www.w3.org', 'x.com', 'raw.githubusercontent.com', 'img.shields.io',
]);
/** A line that must know an old name, to recognise it in the user's own project, says so with this comment. */
const ALLOW = 'names-gate:';

/** Problems in one text. `code` also checks every https host against HOSTS. */
export function scan(text, name = 'text', { hosts = false } = {}) {
  const out = [];
  let generated = false;
  text.split('\n').forEach((line, i) => {
    if (line.includes('gully-header:start')) generated = true; // README banner, generated in gully-labs/.github
    if (!generated && !line.includes(ALLOW)) {
      for (const [re, why] of RETIRED) { const m = re.exec(line); if (m) out.push(`${name}:${i + 1} ${why}: ${m[0]}`); }
      if (hosts) for (const m of line.matchAll(/https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/gi)) if (!HOSTS.has(m[1].toLowerCase())) out.push(`${name}:${i + 1} host not on the live list: ${m[1]}`);
    }
    if (line.includes('gully-header:end')) generated = false;
  });
  return out;
}

export function scanRepo(root) {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((f) => /\.(ts|js|mjs|json|md|txt|html|css|yml|toml|rs)$/.test(f))
    .filter((f) => !/(^|\/)(test|fixtures|dist|out)\/|package-lock\.json$|^scripts\/names-gate\.mjs$|^packages\/desktop\/ui\/app\.js$/.test(f))
    .filter((f) => existsSync(path.join(root, f)));
  return { files, problems: files.flatMap((f) => scan(readFileSync(path.join(root, f), 'utf8'), f, { hosts: /^packages\/[^/]+\/(src|ui|media)\//.test(f) })) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { files, problems } = scanRepo(root);
  if (files.length < 40) problems.push(`only ${files.length} files scanned`);
  if (problems.length) { console.error(`names gate: ${problems.length} problem(s)\n` + problems.join('\n')); process.exit(1); }
  console.log(`names gate ok: ${files.length} files`);
}
