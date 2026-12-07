# gully-devtools

Gully for developers: CLI (`gully`), VS Code / Cursor extension, GitHub App handler, Tauri desktop app. MIT, TypeScript. Packages publish to npm under @gullylabs. Read `SPEC.md` first (owner steps, what is unverified).

## Quick start

Not on npm yet: run the `gully` CLI from a checkout (Node 20+).

```sh
git clone https://github.com/gully-labs/gully-devtools && cd gully-devtools
npm install && npm run build
node packages/cli/dist/src/bin.js --help      # the gully command
```

Use it with the read-only MCP server [gully-mcp](https://github.com/gully-labs/gully-mcp) and the [Gully Chain docs](https://docs.gullychain.xyz/?utm_source=github&utm_medium=readme&utm_campaign=gully-devtools). Star the repo and follow [@Gully_Labs on X](https://x.com/Gully_Labs) for releases.

## Develop

- `npm install && npm test` builds everything and runs 33 tests.
- `npm run shots` makes desktop UI screenshots with the laptop's Edge.
- Packages: `packages/core` (shared layer), `cli`, `vscode`, `github-app`, `desktop`, `assets/brand` (kit files, byte-identical).
- Docs text for docs.gullychain.xyz / docs.gullyrpc.xyz: `docs/gully-for-developers.md`.
