# Gully developer tools: SPEC (2026-11-23)

Status: built and tested locally, NOT published, NOT deployed. Repo: `gully-devtools` (MIT, TypeScript, private until the owner decides).

## 1. What exists

| Package | Path | What it is | Tests |
|---|---|---|---|
| `@gullylabs/devtools-core` | packages/core | Shared layer: tool client contract, Gully AI client, Solidity reader + diff analysis, secret redaction, device-flow login, credits client, workspace checks | 14 |
| `@gullylabs/cli` (bin `gully`) | packages/cli | Umbrella CLI | 8 |
| `gully-dev-copilot` (VS Code / Cursor / Open VSX) | packages/vscode | Sidebar chat, commands, status chip, opt-in address hover | 5 (logic) + VSIX packages |
| `@gullylabs/github-app` | packages/github-app | PR review webhook handler (no deployment) | 6 |
| Desktop (Tauri 2) | packages/desktop | Web UI (built, screenshotted) + Rust shell (UNBUILT: no Rust on the laptop) | screenshots only |
| `@gullylabs/devtools-checks` | packages/checks | Product modules (core, swoop, rpc, pay, id, multisig, web, secrets), snippets, airdrop CSV and Safe batch validators, Pay/Swoop signing helpers, SARIF | 17 + 3 (Action) |
| GitHub Action `gully-check` | action/ | Composite action, bundled `dist/index.js`, offline, SARIF + summary, never blocks unless `fail-on` | with checks |
| Brand assets | packages/assets/brand | Kit files byte-identical, `SHA256SUMS` | |

`npm test` runs build + 33 tests. Screenshots: `gully-protocol/design/gully-devtools-2026-11-23/` (desktop UI, light/dark, 390 and 1440, Edge, no console errors, no sideways scroll).

## 2. Shared tool layer (contract with the Gully MCP lane)

`gully-mcp` (gully-labs/gully-mcp, commit c6b4752, private) exports `createRunner(cfg?, { fetch? })` returning `{ call(name, args?), tools }`. `call` answers an MCP result (`{content:[{type:'text', text}], isError?}`); the text is the envelope `{ok, tool, network, source, notes, data}`, or `{ok:false, tool, error:{code, message, hint?}}` (bad input = `bad_input`), or a `{truncated:true, note, preview}` notice. `core/src/clients.ts` `loadMcpClient()` loads it with a real dynamic import (works from our CommonJS output), parses the text into our `ToolEnvelope` (`envelopeFromMcpResult`, truncation = `too_large`) and falls back to `DirectClient`, then to `FixtureClient` with `--offline`. gully-mcp is an OPTIONAL peer dependency of the core (private repo, not on npm: install it from the git URL or a local built copy, e.g. `npm i --no-save ../gully-mcp`; it needs `npm run build` first because `dist` is not committed). Verified: a test loads the real built gully-mcp (set `GULLY_MCP_PATH` to its `dist/index.js` file URL) with a fake fetch: `chain_info` ok, bad address = `bad_input`. Fixtures were corrected to the real shapes: `get_gully_core_addresses` = `{chains:[{chainId, network, contracts}]}`, `search_docs` results carry `description` + `slug` (not `snippet`). Still unchecked: fixture shapes of tools other than chain_info, get_gully_core_addresses and search_docs against live answers.

## 3. CLI decision (coordinator, 2026-11-23)

- ONE umbrella package `@gullylabs/cli`, bin `gully`. Unscoped `gully` on npm belongs to someone else (do not plan on `npx gully`); zero-install path: `npx @gullylabs/cli`. Scaffolder name: `create-gully-app` (reserved name; today `gully init` runs `@gullylabs/create-core-app`).
- Groups built: `gully ai ask|explain|credits` (`ai chat` maps to ask), `gully core <args>` (passes through to `@gullylabs/core-cli`), `gully chain`, `gully token`, `gully docs`, `gully id login|logout`, `gully mcp` (starts gully-mcp), `gully init`, `gully doctor`, `gully completion bash|zsh|fish|pwsh`. Old flat forms (`gully ask`, `login`, ...) still work. `--json` everywhere, `--offline` for sample data.
- Planned, answer "not built yet": `gully pay`, `gully swoop`.
- Telemetry OFF (nothing collected; stated in help and `doctor`). Config and token under `~/.gully` (token file mode 0600; editor and desktop use the OS keychain/SecretStorage). Interactive `gully ai chat` (multi-turn REPL) is mapped to a single ask today.
- **Gully Core CLI branding/upgrade (work item, not done here):** `@gullylabs/core-cli` 0.3.1 keeps bins `core-cli`, `gullycore`, `create-gully-core-hook`; add under `gully core`: `launch`, `locks`, `airdrop` (500 holders + CSV + snapshot via the SDK's `parseAirdropCsv`/`buildAirdrop`), `fees`, `verify`, hook scaffolding, simulate-before-send, `--json`, and the same Gully banner/colours/plain words. Needs a change in gully-labs/gully-core-sdk (public repo, owner 2FA to publish). The umbrella wraps it without code changes, so the upgrade lands in `gully core` automatically.
- **Package reservation (owner 2FA, publish a 0.0.1 placeholder with a README pointing to the real package):** `@gullylabs/cli` (publish the real 0.1.0 instead), `@gullylabs/ai`, `@gullylabs/mcp`, `@gullylabs/credits`, `gully-cli`, `create-gully-app`, `gullyai`. All free (404) on 2026-11-23 per the coordinator; re-check before publishing. Also reserve on Open VSX / VS Marketplace: publisher `gully-labs`, extension `gully-dev-copilot`.

## 4. Sign-in and credits

- Credits (ALIGNED, gully-rpc PR #65, flags off): `GET {credits api}/v1/me/balance` with a Gully ID bearer answers `{sub, parts:{paid, plan, promo}, total}` in integer micro-USD; credits are prepaid USD and never expire (spec `gully-rpc/credits/docs/SPEC.md`). `core/src/credits.ts` parses exactly that and prints "$12.00 in credits (paid, plan, promo). Credits never expire."; the editor chip reads "Gully ID | $12.00" (not a credit count). Errors are `{error, code}`; 401/403 = sign in again. The product-side `@gullylabs/credits` client (reserve/commit with a product token) is server-only and is NOT used by developer tools.
- STILL ASSUMED (not confirmed by any live service):
  1. Credits public host `https://credits.gullylabs.xyz` (from the chip docs; the service is not deployed).
  2. That the Gully ID access token the device flow returns is accepted by the credits service's userinfo check (`GULLY_ID_USERINFO_URL`, itself assumed `{sub}`).
  3. Device grant: `https://gullyid.xyz/oauth2/device/auth` and `/oauth2/token`; Hydra must have the device grant enabled; public client `gully-devtools` with scopes `openid offline_access ask credits:read` must be registered; a user-code page must exist. Refresh-token use is not implemented (people sign in again).
  4. Gully AI `POST https://api.gullylabs.xyz/api/ask`: header `X-Requested-With: gully` and `{question, history}` are read from website/server/ask.mjs; the extra `client` and `system` fields we send are unconfirmed and may be ignored, and the web Ask route may not accept a Gully ID bearer yet (it gives anonymous limits). No credits are charged by Ask today.
  5. Cost-before-run: only text helpers exist; no job runner quotes or reserves credits (needs the product-token path through a Gully server).

## 5. Safety rules implemented (and tested)

1. Nothing is sent without an explicit action. Editor: modal "Send N characters from <files> to Gully AI?" listing exactly what leaves; desktop reads the clipboard only on button press or the hotkey; CLI `explain --ai` sends facts, never files; the "check my integration" command reads files locally and sends nothing.
2. `redactSecrets` strips 32-byte hex keys in quotes, `*_KEY/SECRET/TOKEN/PASSWORD/MNEMONIC` assignments, bearer tokens, key-shaped strings, 12+ word lines. Heuristic: not a guarantee, so the preview shows what was removed.
3. Untrusted data (selection, files, chain text) goes inside nonce-tagged `<untrusted-...>` blocks; answers are rendered as text (never HTML).
4. `softenClaims` rewrites "is safe / audited / vetted / no scam / guaranteed" in answers; every output ends with the information-only line; generated tests carry "draft, not audited".
5. No signing, sending or deploying anywhere. Hover is OFF by default and sends only the 0x address.
6. Fee-rule comparison in diffs uses the owner's numbers (builders 0.30%, core cap 0.40%, kre8 1%) as information, not a verdict.

## 6. Editor extension

- Engine `^1.100.0`; `@types/vscode` ^1.100.0 (latest types on npm is 1.146.0; 1.100 chosen so older editors and Cursor/VSCodium forks still load it; verify against the target editors). Uses WebviewViewProvider with strict CSP and nonce, SecretStorage, `showInformationMessage({modal})`, HoverProvider, StatusBarItem. Sources: code.visualstudio.com/api (extension guides: webviews, secret storage, UX guidelines). Untrusted workspaces: "limited" declared; virtual workspaces unsupported.
- Status bar chip text is "Gully ID | N credits" (status bars cannot draw the mark; the Gully mark is the activity-bar icon: kit `mark-mono-white.svg`, byte-identical).
- VERIFIED: tsc, 5 logic tests, esbuild bundle, `vsce package` (20 files, 1.24 MB; the owl PNG is 1.2 MB, shrink for the Marketplace if wanted). NOT verified: running inside a real VS Code/Cursor (no `@vscode/test-electron` run: it downloads a full VS Code; wiring is ready to add), the device-flow sign-in, hover, Open VSX publishing. Marketplace icon (square PNG >= 128 px) is not included: the kit has no square PNG mark; owner/designer step.
- Not built: "check against the SDK" is a local checklist (SDK installed, hard-coded addresses/fees/RPC), not type-level API checking; inline hover for `0x` in non-file schemes; Foundry/Hardhat command runner (we only detect and name the test command).

## 7. GitHub App

- Design: opt-in per repo (file `.github/gully-review.json` `{"enabled":true}` must exist on the BASE branch, so a PR cannot enable itself), reads changed `.sol` files through the API as text, never executes them, one comment per PR (edited on every push, marker `<!-- gully-contract-review -->`), never approves/requests changes/merges/sets checks. Permissions: Contents read, Pull requests write (comments), Metadata read. Events: `pull_request`.
- Threat model: (1) forged webhooks: HMAC-SHA256 `X-Hub-Signature-256`, timing-safe, checked before any call; (2) fork PRs and malicious source: text only, size caps (20 files, 200 KB each), parser is brace-scanning with no eval; (3) prompt injection: the diff analysis is deterministic (no model in this handler), comment text is built from parsed names and fixed sentences; any later AI summary must use the untrusted-block pattern; (4) comment spam/abuse: single editable comment, opt-in, draft PRs skipped; (5) secrets: only the webhook secret and the app private key (owner holds; never in the repo); (6) privacy: source is not stored; log only repo, PR number, outcome; (7) wrong claims: output never says safe/audited and ends with the information-only line.
- Not built: the HTTP server, installation-token auth, the real `GitHubPort` over Octokit, rate limiting, deployment. Reader limits: it parses with brace scanning, not a compiler (inheritance across files, imports, and storage packing are not resolved; storage-layout checks compare declared order and types only).
- Owner steps: register the GitHub App (name, webhook URL, secret, private key), install on chosen repos, host the handler on Gully infrastructure (gully box container, localhost-only behind Caddy), counsel review of the comment wording.

## 8. Desktop app

- Tauri 2.12.6 on npm (`@tauri-apps/cli`), license `Apache-2.0 OR MIT` (checked with `npm view`). Rust is NOT installed on the laptop (`cargo` and `rustc` absent), so `src-tauri` is written against Tauri 2 docs and has never been compiled; the web UI (`ui/`) is built and screenshotted in Edge. First step on a machine with Rust: `cargo install tauri-cli`, then `cargo tauri dev` in packages/desktop and fix any API drift in `main.rs`.
- Built in design: tray icon + menu (Open, Explain clipboard, Quit), global hotkey Ctrl+Shift+G (emits `explain-clipboard`), `read_clipboard` command (only when asked), chat, credits chip, Light/Dark, signed-update config (`plugins.updater`, `createUpdaterArtifacts`), minimal capabilities, CSP limited to Gully hosts.
- Auto-update design: Tauri updater with an Ed25519 key pair made by `cargo tauri signer generate` (private key held by the owner, never in the repo; public key goes into `tauri.conf.json`), update manifest served at `https://gullylabs.xyz/desktop/updates/{{target}}/{{arch}}/{{current_version}}` (endpoint not built).
- Build notes: Windows (NSIS/MSI, needs WebView2 and MSVC build tools), macOS (dmg; needs Apple Developer ID, notarization), Linux (AppImage/deb; webkit2gtk). Code-signing certificates and the Apple Developer account are owner items. Real clipboard-read from the Rust side, real tray and hotkey behaviour on each OS: unverified.
- The desktop UI imports core sources directly (browser bundle); sign-in in the desktop app is not wired yet (the chip shows "Sign in"); use the CLI/editor to sign in, or build the device flow screen next.

## 9. UI and brand

Kit marks and owl files are copied byte-identical (`packages/assets/brand/SHA256SUMS`); the wordmark is never typed. Colours from the kit (navy #0E1C38, blue #3754A0, light blue #6F8DDF, ground #F1F3F8); Light/Dark tokens in `core/src/brand.ts`. Owl in empty states. Plain words, no jargon on primary screens. Terminal banner/colours: only a one-line text banner constant exists (`BANNER`); a styled banner with the mark is not built.

## 9b. Product modules (owner order 2026-11-23: one extension, one GitHub App, one Action, modules per product)

Docs table of what each module does and never does: docs/modules.md. Rules by module, with their ids, live in packages/checks/src/modules.ts and tools.ts; every rule has a test with a good and a bad fixture.
- Facts used (sources read 2026-11-23): Gully Pay webhook format from gull-pay docs/webhooks and dev-portal.service.ts (`X-GullyPay-Timestamped-Signature: t=<unix>,v1=<HMAC-SHA256 of "t.rawBody">`, 5 minute tolerance, `X-GullyPay-Event-Id` for dedupe); Swoop postback headers from gully-offerwall docs/pay-per-action.md (`X-Gully-Signature` = hex HMAC-SHA256(secret, `timestamp.nonce.rawBody`), 300 s window, nonce never reused, `X-Gully-Event-Id`); fee rules and the keyless RPC URL pattern from CLAUDE.md; hook permission bitmap bit order from the Pancake Infinity CL hook layout (afterSwap = bit 7 = 0x0080, as the Swoop conversion hook).
- Ported, not imported: the airdrop validator (500 recipients, exact decimals, duplicates) mirrors gully-core-sdk branch feat/airdrop-product-limit, which is not on npm; switch to `parseAirdropCsv`/`checkAirdropList` when 0.3.2 is published.
- NOT verified: the Transaction Builder JSON shape is from memory of the Safe Transaction Builder export (version, chainId as string, meta, transactions[to,value,data]), not from a live export: import a real file once. Dev API snippet parameters follow the dev-api lane's notes, not docs.gullyrpc.xyz. kre8 embed snippet uses a placeholder path. Swoop CSP/sandbox rules assume the unit is served from swoopads.xyz in a sandboxed frame (per the tag docs); the SRI hash is never hard-coded: it must be copied from docs.swoopads.xyz/tag. Rules are text patterns: they miss code built dynamically and can flag harmless lines (use a `gully-allow` comment).
- Never echoes a secret: the secrets and rpc rules report file and line only (tested against comments, SARIF and markdown).

## 10. Owner steps (all)

1. Create the repo `gully-labs/gully-devtools` (private) and push this folder.
2. npm 2FA: reserve names (section 3), publish `@gullylabs/devtools-core` then `@gullylabs/cli` (core is a dependency; `devtools-core` name is also free to check), after the Gully ID device grant and credits endpoint exist.
3. VS Marketplace + Open VSX publisher accounts and tokens (`vsce publish`, `ovsx publish`); square icon.
4. GitHub App registration; hosting for the webhook.
5. Tauri signing key; Windows code-signing certificate; Apple Developer account; update host.
6. Gully ID: device grant + client `gully-devtools`. Credits lane: confirm the balance API.
7. Counsel: wording of explanations ("information only"), PR comment text, the ask-before-send disclosure and the redaction claim, children/regions.

Added for the modules:
8. GitHub App registration (Settings > Developer settings): name, webhook URL, webhook secret, private key; permissions Contents read, Pull requests write, Metadata read; event pull_request only; install on chosen repos; host the handler (gully box container, localhost behind Caddy). Repos opt in with `.github/gully-review.json` on the default branch.
9. GitHub Action: create the repo `gully-labs/gully-check`, copy `action/` (with the built `dist/index.js`) to its root, tag `v1`, and (optional) list it on the GitHub Marketplace (needs the account's Marketplace terms, a unique action name, branding and a README). Pin by commit SHA in your own workflows.
10. VS Marketplace + Open VSX publisher accounts (publisher `gully-labs`), tokens, square icon (see section 6).
11. Counsel: the wording of findings and comments ("information only", "not an audit"), the claim-softening rule, crypto-related guidance in snippets (fees, hooks, airdrops), and the privacy statement for the App (it reads changed files through the GitHub API and stores none).

## 11. Unverified summary

Live calls to Gully AI, Gully ID, credits, Sourcify and RPC were NOT made (all tests use fakes/fixtures). Not run: VS Code integration test, Tauri build, GitHub App against real GitHub, `gully mcp` against a real gully-mcp, `gully core` against real core-cli 0.3.1 (passthrough is a thin `npx` spawn).
