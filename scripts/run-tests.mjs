// Runs every built test file with node --test. Node 20 does not expand globs given to --test (Node 21+ does), and the
// packages say "node >= 20", so the files are listed here instead of by the shell.
import { readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const files = [];
for (const p of ['checks', 'core', 'cli', 'github-app', 'vscode']) {
  const dir = join('packages', p, 'dist', 'test');
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).sort()) if (f.endsWith('.test.js')) files.push(join(dir, f));
}
if (!files.length) { console.error('no built test files: run npm run build first'); process.exit(1); }
const r = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(r.status ?? 1);
