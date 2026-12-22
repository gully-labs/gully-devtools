# Gully developer tools: SPEC

Status: built and tested locally, NOT published, NOT deployed. Repo: `gully-devtools` (MIT, TypeScript, private until the owner decides).

## 1. What exists

| Package | Path | What it is | Tests |
|---|---|---|---|
| `@gullylabs/devtools-core` | packages/core | Shared layer: tool client contract, Zayden API client, Solidity reader + diff analysis, secret redaction, workspace checks | 14 |
| `@gullylabs/cli` (bin `gully`) | packages/cli | Umbrella CLI | 8 |
| `zayden-dev-copilot` (VS Code / Cursor / Open VSX) | packages/vscode | Sidebar chat, commands, status chip, opt-in address hover | 5 (logic) + VSIX packages |
| `@gullylabs/github-app` | packages/github-app | PR review webhook handler (no deployment) | 6 |
| Desktop (Tauri 2) | packages/desktop | Web UI (built, screenshotted) + Rust shell (UNBUILT: no Rust on the laptop) | screenshots only |
| `@gullylabs/devtools-checks` | packages/checks | Product modules (core, swoop, rpc, pay, id, multisig, web, secrets), snippets, airdrop CSV and Safe batch validators, Pay/Swoop signing helpers, SARIF | 17 + 3 (Action) |
| GitHub Action `gully-check` | action/ | Composite action, bundled `dist/index.js`, offline, SARIF + summary, never blocks unless `fail-on` | with checks |
| Brand assets | packages/assets/brand | Kit files byte-identical, `SHA256SUMS` | |

`npm test` runs build + 33 tests. Screenshots: `gully-protocol/design/gully-devtools-2026-11-23/` (desktop UI, light/dark, 390 and 1440, Edge, no console errors, no sideways scroll).

## 2. Shared layer (0.2.0, 2026-12-22)

One client, `core/src/api.ts`, reads the public Zayden API: `POST /v1/explain`, `GET /v1/token/<chain>/<address>`, `GET /v1/explain/chains`, `GET /v1/status`; `core/src/ask.ts` calls `POST /v1/ask`. No key. `--offline` uses built-in samples, always labelled. ABI and Solidity are read locally and never sent.

Limits seen live: a question is at most 2,000 characters with its context; without an account a network address gets 3 written answers in total, then the matching doc sections (`state: signin_required`); Explain 10 a minute.

## 3. Command line

- Package `@gullylabs/cli`, command `gully`, one bundled file with no runtime dependencies, so the `.tgz` installs without npm access. Unscoped `gully` on npm belongs to someone else.
- `gully core` runs `@gullycore/cli`, `gully init` runs `@gullycore/create-app`, `gully mcp` runs `@askzayden/mcp`.
- Command name for Zayden (owner decides): `zayden`. Free on npm on 2026-12-22: `zayden`, `zayden-cli`, `@askzayden/cli`.
- Telemetry off.

## 4. Sign-in: not open

`gully id login` exists but is in no help text: `https://oriden.xyz/oauth2/device/auth` answers `invalid_client` until the public client `gully-devtools` (device grant) is registered in Oriden. It is what lets a person use their 20 written answers a day here. Credits were removed: there is no live service.

## 5. Safety rules implemented (and tested)

1. Nothing is sent without an explicit action. Editor: modal "Send N characters from <files> to Zayden?" listing exactly what leaves; desktop reads the clipboard only on button press or the hotkey; the "check my integration" command reads files locally and sends nothing.
2. `redactSecrets` strips 32-byte hex keys in quotes, `*_KEY/SECRET/TOKEN/PASSWORD/MNEMONIC` assignments, bearer tokens, key-shaped strings, 12+ word lines. Heuristic: not a guarantee, so the preview shows what was removed.
3. Untrusted data (selection, files, chain text) goes inside nonce-tagged `<untrusted-...>` blocks; answers are rendered as text (never HTML).
4. `softenClaims` rewrites "is safe / audited / vetted / no scam / guaranteed" in answers; every output ends with the information-only line; generated tests carry "draft, not audited".
5. No signing, sending or deploying anywhere. Hover is OFF by default and sends only the 0x address.
6. Fee-rule comparison in diffs uses the owner's numbers (builders 0.30%, core cap 0.40%, kre8 1%) as information, not a verdict.

## 6. Editor extension

- `zayden-dev-copilot`, engine `^1.100.0`, commands and settings `zayden.*`, webview with a strict CSP and nonce. Marks: Zayden kit files, byte-identical.
- "Explain selection" and "Draft a Foundry test" need a written answer (section 2 limits). Without one the person is told so; Solidity still gets the facts read on the computer.
- "Check my integration" is a local checklist, not type-level API checking.

## 7. GitHub App

- Design: opt-in per repo (file `.github/gully-review.json` `{"enabled":true}` must exist on the BASE branch, so a PR cannot enable itself), reads changed `.sol` files through the API as text, never executes them, one comment per PR (edited on every push, marker `<!-- gully-contract-review -->`), never approves/requests changes/merges/sets checks. Permissions: Contents read, Pull requests write (comments), Metadata read. Events: `pull_request`.
- Threat model: (1) forged webhooks: HMAC-SHA256 `X-Hub-Signature-256`, timing-safe, checked before any call; (2) fork PRs and malicious source: text only, size caps (20 files, 200 KB each), parser is brace-scanning with no eval; (3) prompt injection: the diff analysis is deterministic (no model in this handler), comment text is built from parsed names and fixed sentences; any later AI summary must use the untrusted-block pattern; (4) comment spam/abuse: single editable comment, opt-in, draft PRs skipped; (5) secrets: only the webhook secret and the app private key (owner holds; never in the repo); (6) privacy: source is not stored; log only repo, PR number, outcome; (7) wrong claims: output never says safe/audited and ends with the information-only line.
- Not built: the HTTP server, installation-token auth, the real `GitHubPort` over Octokit, rate limiting, deployment. Reader limits: it parses with brace scanning, not a compiler (inheritance across files, imports, and storage packing are not resolved; storage-layout checks compare declared order and types only).
- Owner steps: register the GitHub App (name, webhook URL, secret, private key), install on chosen repos, host the handler on Gully infrastructure (gully box container, localhost-only behind Caddy), counsel review of the comment wording.

## 8. Desktop app

- Tauri 2.12.6 on npm (`@tauri-apps/cli`), license `Apache-2.0 OR MIT` (checked with `npm view`). Rust is NOT installed on the laptop (`cargo` and `rustc` absent), so `src-tauri` is written against Tauri 2 docs and has never been compiled; the web UI (`ui/`) is built and screenshotted in Edge. First step on a machine with Rust: `cargo install tauri-cli`, then `cargo tauri dev` in packages/desktop and fix any API drift in `main.rs`.
- Built in design: tray icon + menu (Open, Explain clipboard, Quit), global hotkey Ctrl+Shift+G (emits `explain-clipboard`), `read_clipboard` command (only when asked), chat, Light/Dark, signed-update config (`plugins.updater`, `createUpdaterArtifacts`), minimal capabilities, CSP limited to Gully hosts.
- Auto-update design: Tauri updater with an Ed25519 key pair made by `cargo tauri signer generate` (private key held by the owner, never in the repo; public key goes into `tauri.conf.json`), update manifest served at `https://gullylabs.xyz/desktop/updates/{{target}}/{{arch}}/{{current_version}}` (endpoint not built).
- Build notes: Windows (NSIS/MSI, needs WebView2 and MSVC build tools), macOS (dmg; needs Apple Developer ID, notarization), Linux (AppImage/deb; webkit2gtk). Code-signing certificates and the Apple Developer account are owner items. Real clipboard-read from the Rust side, real tray and hotkey behaviour on each OS: unverified.
- The desktop UI imports core sources directly (browser bundle).

## 9. UI and brand

Kit marks and owl files are copied byte-identical (`packages/assets/brand/SHA256SUMS`); the wordmark is never typed. Colours from the kit (navy #0E1C38, blue #3754A0, light blue #6F8DDF, ground #F1F3F8). Owl in empty states. Plain words, no jargon on primary screens. 

## 9b. Product modules (owner order 2026-11-23: one extension, one GitHub App, one Action, modules per product)

Docs table of what each module does and never does: docs/modules.md. Rules by module, with their ids, live in packages/checks/src/modules.ts and tools.ts; every rule has a test with a good and a bad fixture.
- Facts used (sources read 2026-11-23): Tendra webhook format from gull-pay docs/webhooks and dev-portal.service.ts (`X-GullyPay-Timestamped-Signature: t=<unix>,v1=<HMAC-SHA256 of "t.rawBody">`, 5 minute tolerance, `X-GullyPay-Event-Id` for dedupe); Swoop postback headers from gully-offerwall docs/pay-per-action.md (`X-Gully-Signature` = hex HMAC-SHA256(secret, `timestamp.nonce.rawBody`), 300 s window, nonce never reused, `X-Gully-Event-Id`); fee rules and the keyless RPC URL pattern from CLAUDE.md; hook permission bitmap bit order from the Pancake Infinity CL hook layout (afterSwap = bit 7 = 0x0080, as the Swoop conversion hook).
- Ported, not imported: the airdrop validator (500 recipients, exact decimals, duplicates) mirrors gully-core-sdk branch feat/airdrop-product-limit, which is not on npm; switch to `parseAirdropCsv`/`checkAirdropList` when 0.3.2 is published.
- NOT verified: the Transaction Builder JSON shape is from memory of the Safe Transaction Builder export (version, chainId as string, meta, transactions[to,value,data]), not from a live export: import a real file once. Railhaus API snippet parameters: check docs.railhaus.xyz/api. kre8 embed snippet uses a placeholder path. Swoop CSP/sandbox rules assume the unit is served from swoopads.xyz in a sandboxed frame (per the tag docs); the SRI hash is never hard-coded: it must be copied from docs.swoopads.xyz/tag. Rules are text patterns: they miss code built dynamically and can flag harmless lines (use a `gully-allow` comment).
- Never echoes a secret: the secrets and rpc rules report file and line only (tested against comments, SARIF and markdown).

## 10. Owner steps (all)

1. Create the repo `gully-labs/gully-devtools` (private) and push this folder.
2. npm 2FA: reserve names (section 3), decide the package and command name, then publish the command line (one bundled file, no other package needed).
3. VS Marketplace + Open VSX publisher accounts and tokens (`vsce publish`, `ovsx publish`).
4. GitHub App registration; hosting for the webhook.
5. Tauri signing key; Windows code-signing certificate; Apple Developer account; update host.
6. Oriden: device grant + client `gully-devtools`.
7. Counsel: wording of explanations ("information only"), PR comment text, the ask-before-send disclosure and the redaction claim, children/regions.

Added for the modules:
8. GitHub App registration (Settings > Developer settings): name, webhook URL, webhook secret, private key; permissions Contents read, Pull requests write, Metadata read; event pull_request only; install on chosen repos; host the handler (gully box container, localhost behind Caddy). Repos opt in with `.github/gully-review.json` on the default branch.
9. GitHub Action: create the repo `gully-labs/gully-check`, copy `action/` (with the built `dist/index.js`) to its root, tag `v1`, and (optional) list it on the GitHub Marketplace (needs the account's Marketplace terms, a unique action name, branding and a README). Pin by commit SHA in your own workflows.
10. VS Marketplace + Open VSX publisher accounts (publisher `gully-labs`), tokens, square icon (see section 6).
11. Counsel: the wording of findings and comments ("information only", "not an audit"), the claim-softening rule, crypto-related guidance in snippets (fees, hooks, airdrops), and the privacy statement for the App (it reads changed files through the GitHub API and stores none).

## 11. What is checked against live services

`npm run live` runs every read command against the live Zayden API, Railhaus and npm. Not run: Tauri build, the GitHub App against real GitHub, a signed-in written answer (section 4).
