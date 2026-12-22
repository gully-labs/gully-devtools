<!-- gully-header:start (generated: gully-labs/.github brand/readme, do not edit by hand) -->
<a href="https://gullylabs.xyz">
  <picture>
    <source media="(prefers-color-scheme: dark) and (max-width: 600px)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-devtools-dark-narrow.svg">
    <source media="(max-width: 600px)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-devtools-light-narrow.svg">
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-devtools-dark.svg">
    <img alt="Gully Labs: gully-devtools. Gully for developers. The gully CLI, a VS Code and Cursor extension, a GitHub App and a desktop app. Not on npm yet: run it from a checkout." src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/banners/gully-devtools-light.svg" width="100%">
  </picture>
</a>

<p align="center">
  <a href="https://docs.gullychain.xyz/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/docs-chain-dark.svg"><img alt="Developer docs on docs.gullychain.xyz" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/docs-chain-light.svg" height="40"></picture></a>
  <a href="https://gullylabs.xyz"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/site-dark.svg"><img alt="Website: gullylabs.xyz" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/site-light.svg" height="40"></picture></a>
  <a href="https://x.com/Gully_Labs"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/x-dark.svg"><img alt="Gully Labs on X" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/x-light.svg" height="40"></picture></a>
  <a href="https://github.com/gully-labs"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/github-dark.svg"><img alt="Gully Labs on GitHub" src="https://raw.githubusercontent.com/gully-labs/.github/main/brand/readme/buttons/labs/github-light.svg" height="40"></picture></a>
</p>
<p align="center">
  <a href="https://github.com/gully-labs/gully-devtools/blob/HEAD/LICENSE"><img alt="Licence" src="https://img.shields.io/github/license/gully-labs/gully-devtools?color=3754A0"></a>
</p>

**What it is:** Gully for developers: the `gully` CLI, a VS Code / Cursor extension, a GitHub App handler and a Tauri desktop app. TypeScript, MIT.  
**Install:** `git clone https://github.com/gully-labs/gully-devtools && cd gully-devtools && npm install && npm run build`  
**First call:** `node packages/cli/dist/src/bin.js --help`: the gully command

---
<!-- gully-header:end -->

# gully-devtools

Gully for developers: CLI (`gully`), VS Code / Cursor extension (Zayden Dev Copilot), GitHub App handler, Tauri desktop app. MIT, TypeScript. Read `SPEC.md` first (owner steps, what is unverified).

## Quick start

Not on npm yet: run the `gully` CLI from a checkout (Node 20+).

```sh
git clone https://github.com/gully-labs/gully-devtools && cd gully-devtools
npm install && npm run build
node packages/cli/dist/src/bin.js --help      # the gully command
```

Use it with the read-only [Zayden MCP server](https://docs.askzayden.xyz/mcp/). Star the repo and follow [@askzayden on X](https://x.com/askzayden) for releases.

## Develop

- `npm install && npm test` builds everything and runs the tests, including the names gate (`npm run gate`): it fails on a retired product name, host, package or chain.
- `npm run package` writes the editor `.vsix` and the command line `.tgz`.
- `npm run live` runs every read command against the live Zayden API.
- `npm run shots` makes desktop UI screenshots with the laptop's Edge.
- Packages: `packages/core` (shared layer), `cli`, `vscode`, `github-app`, `desktop`, `assets/brand` (kit files, byte-identical).
- Docs text: `docs/gully-for-developers.md`.
