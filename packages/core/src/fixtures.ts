import type { ToolName } from "./tools";

/**
 * Offline sample answers shaped like gully-mcp's `data`. Addresses are obvious placeholders, not real contracts.
 * Replace with recorded gully-mcp answers once its fixtures are final (SPEC.md section 2).
 */
export const SAMPLE_TOKEN = "0x00000000000000000000000000000000000a11ce";
export const SAMPLE_TX = "0x" + "ab".repeat(32);
export const SAMPLE_CONTRACT = "0x00000000000000000000000000000000000c0de1";

export const FIXTURES: Partial<Record<ToolName, (args: Record<string, unknown>) => unknown>> = {
  chain_info: () => ({
    chains: [
      { chainId: 485590, name: "Gully Chain Testnet", kind: "testnet", note: "Testnet: no real value." },
      { chainId: 8453, name: "Base", kind: "mainnet" },
    ],
  }),
  get_balance: (a) => ({ address: a.address ?? SAMPLE_TOKEN, native: 1.25, wei: "1250000000000000000" }),
  get_transaction: (a) => ({
    tx: { hash: a.hash ?? SAMPLE_TX, from: SAMPLE_TOKEN, to: SAMPLE_CONTRACT, value: "0x0", input: "0xa9059cbb" },
    receipt: { status: "0x1", gasUsed: "0xb2d0", logs: [{ topics: ["0xddf252ad"] }] },
  }),
  explain_transaction: (a) => ({
    hash: a.hash ?? SAMPLE_TX,
    status: "success",
    summary: "Calls transfer(address,uint256) on a token contract and moves 10 tokens.",
    calls: [{ function: "transfer(address,uint256)", to: SAMPLE_CONTRACT }],
    events: [{ name: "Transfer", args: { value: "10000000000000000000" } }],
  }),
  get_token: (a) => ({
    address: a.address ?? SAMPLE_TOKEN,
    symbol: "SAMPLE",
    name: "Sample Token",
    decimals: 18,
    price: "$0.0042",
    marketCap: "$10K MC",
    liquidity: "$1.2K",
    thin: true,
    holders: 31,
    source: "fixture",
  }),
  get_token_holders: () => ({ holders: [{ address: SAMPLE_TOKEN, pct: 12.5 }], total: 31 }),
  get_contract_source: (a) => ({
    name: "SampleVault",
    match: "exact_match",
    address: a.address ?? SAMPLE_CONTRACT,
    abi: [
      { type: "function", name: "deposit", stateMutability: "payable", inputs: [], outputs: [] },
      { type: "function", name: "setFeeBps", stateMutability: "nonpayable", inputs: [{ name: "bps", type: "uint16" }], outputs: [] },
    ],
  }),
  get_gully_core_addresses: () => ({ chainId: 485590, note: "fixture", contracts: { FeeController: SAMPLE_CONTRACT } }),
  search_docs: (a) => ({
    query: a.query,
    results: [
      { title: "Gully Core fees", url: "https://docs.gullycore.xyz/fees", snippet: "Builders pay 0.30% on pools they create. The core caps fees at 0.40%." },
      { title: "Create a Gully Core app", url: "https://docs.gullycore.xyz/create-app", snippet: "npx @gullylabs/create-core-app" },
    ],
  }),
  resolve_name: () => ({ name: "sample.gully", address: SAMPLE_TOKEN }),
  security_scan_summary: () => ({ passed: ["no honeypot sell-back"], flags: ["owner can pause"], note: "Checks you ran, not an audit." }),
};
