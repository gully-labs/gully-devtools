# Gully product modules: what each does and what it never does

One editor extension, one GitHub App, one GitHub Action and one CLI share the same offline checks. Turn modules on or off per tool. Every check reads text on your machine (or the runner); none runs your code. Findings are information, not an audit, and never block a pull request.

| Module | What it does | What it never does |
|---|---|---|
| **Gully Core** | Fee values against the manifest rules (0.30% builder fee, 0.40% cap, set by the chain's Safe); hook permission bitmap vs the functions a hook defines, return-delta hooks, hard-coded addresses (read the manifest instead), sends without a simulation; airdrop CSV validator (up to 500 holders, exact amounts, duplicates); Solidity diff summaries on pull requests (access, upgrade, storage, fees); snippets and scaffold commands | Send a transaction, read a key, call the chain, say a contract is safe or audited |
| **Swoop Ads** | Tag pinned to a version with SRI, CSP and sandbox checks, no sponsor unit on checkout/claim/swap/wallet/sign-in pages, link preview tags, UTM on swoopads.xyz links; pay-per-action postback handling (constant-time compare, 300 s window, nonce, event id); a signature helper for tests | Load the tag, call Swoop, approve a campaign |
| **Gully RPC and Chain** | Keys written into RPC URLs or query strings (reported by place, never printed), JSON-RPC calls that may send null for required arguments, unbounded getLogs; snippets for viem, ethers, Hardhat, Foundry, wallet add-chain, Sourcify verify, the Etherscan-compatible API | Call an RPC, print a key |
| **Gully Pay** | Webhook handlers: signature present, constant-time compare, timestamped signature (5 minute window), raw body, dedupe on event id; handler templates in Express and Flask; a local tester that signs sample events with a throwaway secret and posts only to localhost | Contact Gully Pay, use a real signing secret |
| **Gully ID** | SDK pinned (not the floating file), exact https redirect URIs, CSP allows the SDK; snippets for renderSignIn, openSignIn, the chip | Sign anyone in, read a token |
| **Gully Multisig** | Transaction Builder JSON for Gully chains: chain id, addresses, values, whole-byte calldata, zero address, risky calls (ownership, upgrade, approvals, guard) | Sign, propose or execute a Safe transaction |
| **kre8** | Embed snippets | Read or post anything |
| **Web basics** | Third-party script tags without integrity (SRI) | Fetch the script |
| **Secrets** | Private keys, seed phrases, bearer tokens, key-shaped strings: the place only, never the value | Echo a value into a comment, log or SARIF |

## Where each module runs

| Tool | Modules | Sends anything? |
|---|---|---|
| `gully check`, `gully snippet`, `gully airdrop check`, `gully multisig check` | any (`--modules`) | No |
| `gully pay test-webhook` | pay | One signed sample to localhost only |
| VS Code / Cursor extension | `gully.modules` setting, on save + "Run product checks" | No (the Ask features send only after you confirm) |
| GitHub Action `gully-labs/gully-check` | `modules` input | No network by default; SARIF + job summary |
| GitHub App | `.github/gully-review.json` `modules` | One comment per PR; reads changed files through the GitHub API |

## Turn it on in a repository

```json
// .github/gully-review.json (on the default branch)
{ "enabled": true, "modules": ["core", "swoop", "pay", "secrets"], "ignore": ["docs", "*.md"] }
```

A line with `gully-allow` in a comment is skipped by every rule.

```yaml
# .github/workflows/gully-check.yml
on: [pull_request]
jobs:
  gully:
    runs-on: ubuntu-latest
    permissions: { contents: read, security-events: write }
    steps:
      - uses: actions/checkout@v4
      - uses: gully-labs/gully-check@v1
        with: { modules: "core,swoop,pay,secrets" }
      - uses: github/codeql-action/upload-sarif@v3
        with: { sarif_file: gully-check.sarif }
```
