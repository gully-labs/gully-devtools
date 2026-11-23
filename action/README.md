# gully-check (GitHub Action)

Offline checks for Gully projects. No network, no tokens. Writes SARIF and a job summary; exits 0 unless you set `fail-on`. `dist/index.js` is built by `node scripts/bundle-action.mjs` in the monorepo. To publish: copy this folder (with `dist/`) to the root of the repo `gully-labs/gully-check`, tag `v1`. See ../docs/modules.md.
