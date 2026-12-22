# Gully for developers

Tools that work where you already build. All are open source (MIT), read-only by default, and never send your code anywhere until you press Send. Explanations are information, not an audit and not financial advice.

## The command line: `gully`

Not on npm yet: run it from a checkout, or from the packed `.tgz`.

```
gully ai ask "How do Gully Core fees work?"
gully ai explain 0x<transaction hash>
gully ai explain 0x<contract address> --chain 8453
gully token 0x<token address>
gully chain
gully docs "create a pool"
gully core fees            # Gully Core commands (swaps, pools, liquidity, launches, locks, fees)
gully init my-app          # start a Gully Core app
gully check .              # product checks on your files, nothing is sent
gully doctor
```

Add `--json` for scripts. Telemetry is off.

## Editor: Zayden Dev Copilot (VS Code, Cursor, Open VSX)

A sidebar chat with Zayden, plus commands to explain a transaction, contract or token, explain selected code, draft a Foundry test for the function under your cursor, check your project (local, nothing sent), and insert integration snippets. Before anything is sent, you see exactly what goes (and what was removed, such as keys).

## GitHub App: contract diff summaries

Turn it on per repository. On each pull request it posts one comment in plain words: new or removed functions, changed access rules, upgrade and storage changes, fee changes compared with the Gully Core fee rules, and new native-coin transfers. It reads the changed files as text, never approves or blocks a change, and is not an audit.

## Desktop app

A small tray app. Copy a transaction hash, address, ABI or Solidity code, press Ctrl+Shift+G, and read what it is in plain words. Chat is in the same window.

## MCP server

Use the same read-only chain tools from Claude, Cursor or any MCP client: `gully mcp`, or connect to https://mcp.askzayden.xyz/mcp.

## One tool set for every Gully product

The same offline checks (Gully Core, Swoop Ads, Railhaus, Tendra, Oriden, Morion Safe) run in the CLI (`gully check`), the editor (Problems panel on save), a GitHub Action (`gully-labs/gully-check`, SARIF + summary) and the GitHub App (one comment per pull request). Each module lists what it does and never does: see modules.md.
