# Gully for developers

Tools that work where you already build. All are open source (MIT), read-only by default, and never send your code anywhere until you press Send. Explanations are information, not an audit and not financial advice.

## The command line: `gully`

Try it with no install: `npx @gullylabs/cli`.

```
gully ai ask "How do Gully Core fees work?"
gully ai explain 0x<transaction hash>
gully ai explain 0x<contract address> --chain 8453
gully token 0x<token address>
gully chain
gully docs "create a pool"
gully core fees            # Gully Core commands (swap, pool, liquidity, fees, chain)
gully init my-app          # start a Gully Core app
gully id login             # sign in with Gully ID, no password in the terminal
gully ai credits
gully doctor
```

Add `--json` for scripts. Telemetry is off.

## Editor: Gully Dev Copilot (VS Code, Cursor, Open VSX)

A sidebar chat that knows Gully Core, plus commands to explain selected code, draft a Foundry test for the function under your cursor, check your Gully Core integration (local, nothing sent), and insert integration snippets. Before anything is sent, you see exactly what goes (and what was removed, such as keys). The status bar shows "Gully ID | credits".

## GitHub App: contract diff summaries

Turn it on per repository. On each pull request it posts one comment in plain words: new or removed functions, changed access rules, upgrade and storage changes, fee changes compared with the Gully Core fee rules, and new native-coin transfers. It reads the changed files as text, never approves or blocks a change, and is not an audit.

## Desktop app

A small tray app. Copy a transaction hash, address, ABI or Solidity code, press Ctrl+Shift+G, and read what it is in plain words. Chat and credits are in the same window.

## MCP server

Use the same read-only chain tools from Claude, Cursor or any MCP client: `gully mcp`, or see the gully-mcp README.

## One account, one bill

Sign in once with Gully ID. Credits are shared across the CLI, the editor and the desktop app, and the cost of a job is shown before it runs.

## One tool set for every Gully product

The same offline checks (Gully Core, Swoop Ads, Gully RPC and Chain, Gully Pay, Gully ID, Gully Multisig) run in the CLI (`gully check`), the editor (Problems panel on save), a GitHub Action (`gully-labs/gully-check`, SARIF + summary) and the GitHub App (one comment per pull request). Each module lists what it does and never does: see modules.md.
