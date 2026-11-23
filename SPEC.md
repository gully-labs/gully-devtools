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
| Brand assets | packages/assets/brand | Kit files byte-identical, `SHA256SUMS` | |

`npm test` runs build + 33 tests. Screenshots: `gully-protocol/design/gully-devtools-2026-11-23/` (desktop UI, light/dark, 390 and 1440, Edge, no console errors, no sideways scroll).

## 2. Shared tool layer (contract with the Gully MCP lane)

`gully-mcp` (PROJECTS/gully-mcp) exports `TOOLS`, `runTool(ctx, tool, args)`, `createServer`, `loadConfig`, but no ready-made runner, and it has no `dist` yet. We reuse its tool names and its answer envelope (`{ok, tool, network, source, notes, data|error}`) exactly (`core/src/tools.ts`).

Asked of gully-mcp (one small export; coordinator to relay):

```ts
export function createRunner(cfg?: Partial<Config>): { call(name: ToolName, args: object): Promise<ToolEnvelope> }
```

Today: `loadMcpClient()` tries `import("gully-mcp")` and uses `createRunner` if present; otherwise `DirectClient` (own minimal reads: chain list, native balance, transaction, Sourcify source; everything else answers `not_available` with a hint). `FixtureClient` serves tests and `--offline` with obvious placeholder addresses. When gully-mcp publishes recorded fixtures, replace `core/src/fixtures.ts` with them. Unverified: that every `data` shape in `fixtures.ts` matches gully-mcp's real answers.

## 3. CLI decision (coordinator, 2026-11-23)

- ONE umbrella package `@gullylabs/cli`, bin `gully`. Unscoped `gully` on npm belongs to someone else (do not plan on `npx gully`); zero-install path: `npx @gullylabs/cli`. Scaffolder name: `create-gully-app` (reserved name; today `gully init` runs `@gullylabs/create-core-app`).
- Groups built: `gully ai ask|explain|credits` (`ai chat` maps to ask), `gully core <args>` (passes through to `@gullylabs/core-cli`), `gully chain`, `gully token`, `gully docs`, `gully id login|logout`, `gully mcp` (starts gully-mcp), `gully init`, `gully doctor`, `gully completion bash|zsh|fish|pwsh`. Old flat forms (`gully ask`, `login`, ...) still work. `--json` everywhere, `--offline` for sample data.
- Planned, answer "not built yet": `gully pay`, `gully swoop`.
- Telemetry OFF (nothing collected; stated in help and `doctor`). Config and token under `~/.gully` (token file mode 0600; editor and desktop use the OS keychain/SecretStorage). Interactive `gully ai chat` (multi-turn REPL) is mapped to a single ask today.
- **Gully Core CLI branding/upgrade (work item, not done here):** `@gullylabs/core-cli` 0.3.1 keeps bins `core-cli`, `gullycore`, `create-gully-core-hook`; add under `gully core`: `launch`, `locks`, `airdrop` (500 holders + CSV + snapshot via the SDK's `parseAirdropCsv`/`buildAirdrop`), `fees`, `verify`, hook scaffolding, simulate-before-send, `--json`, and the same Gully banner/colours/plain words. Needs a change in gully-labs/gully-core-sdk (public repo, owner 2FA to publish). The umbrella wraps it without code changes, so the upgrade lands in `gully core` automatically.
- **Package reservation (owner 2FA, publish a 0.0.1 placeholder with a README pointing to the real package):** `@gullylabs/cli` (publish the real 0.1.0 instead), `@gullylabs/ai`, `@gullylabs/mcp`, `@gullylabs/credits`, `gully-cli`, `create-gully-app`, `gullyai`. All free (404) on 2026-11-23 per the coordinator; re-check before publishing. Also reserve on Open VSX / VS Marketplace: publisher `gully-labs`, extension `gully-dev-copilot`.

## 4. Sign-in and credits (assumptions, UNVERIFIED)

- Sign-in: OAuth 2.0 Device Authorization Grant (RFC 8628) against Gully ID (Ory Hydra). Assumed paths `https://gullyid.xyz/oauth2/device/auth` and `/oauth2/token`. Owner/Gully ID lane must (a) enable the device grant on Hydra, (b) register public client `gully-devtools` with scopes `openid offline_access ask credits:read`, (c) host the user-code page. Refresh-token use is not implemented yet (the tools ask the person to sign in again).
- Credits: `GET https://api.gullylabs.xyz/api/credits/balance` returning `{credits, usd?, plan?}` is an ASSUMED shape (credits lane design folder did not exist yet). Change `CREDITS_ENDPOINT`/`parseBalance` in `core/src/credits.ts`. Show cost before heavy jobs: only a text helper exists, no job runner.
- Gully AI: `POST https://api.gullylabs.xyz/api/ask` with header `X-Requested-With: gully` and `{question, history}` is read from website/server/ask.mjs. We additionally send `client` and `system`; the server may ignore them. The server's own limits and key apply. Streaming is not used.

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

## 10. Owner steps (all)

1. Create the repo `gully-labs/gully-devtools` (private) and push this folder.
2. npm 2FA: reserve names (section 3), publish `@gullylabs/devtools-core` then `@gullylabs/cli` (core is a dependency; `devtools-core` name is also free to check), after the Gully ID device grant and credits endpoint exist.
3. VS Marketplace + Open VSX publisher accounts and tokens (`vsce publish`, `ovsx publish`); square icon.
4. GitHub App registration; hosting for the webhook.
5. Tauri signing key; Windows code-signing certificate; Apple Developer account; update host.
6. Gully ID: device grant + client `gully-devtools`. Credits lane: confirm the balance API.
7. Counsel: wording of explanations ("information only"), PR comment text, the ask-before-send disclosure and the redaction claim, children/regions.

## 11. Unverified summary

Live calls to Gully AI, Gully ID, credits, Sourcify and RPC were NOT made (all tests use fakes/fixtures). Not run: VS Code integration test, Tauri build, GitHub App against real GitHub, `gully mcp` against a real gully-mcp, `gully core` against real core-cli 0.3.1 (passthrough is a thin `npx` spawn).
