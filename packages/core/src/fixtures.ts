import type { ToolName } from "./tools";

/**
 * Offline sample answers shaped like gully-mcp's `data`. Addresses are obvious placeholders, not real contracts,
 * except the two public records below (Gully Core's Solana devnet programs and the Gully Oracle testnet feeds), which
 * are kept equal to gully-mcp's bundled records (the GULLY_MCP_PATH test compares them).
 * Replace with recorded gully-mcp answers once its fixtures are final (SPEC.md section 2).
 */
export const SAMPLE_TOKEN = "0x00000000000000000000000000000000000a11ce";
export const SAMPLE_TX = "0x" + "ab".repeat(32);
export const SAMPLE_CONTRACT = "0x00000000000000000000000000000000000c0de1";

/** Gully Core on Solana: devnet only, not audited. Source: gullycore.xyz/manifest.json `solana` block (record 0.2.0-devnet). */
export const GULLY_CORE_SOLANA_DEVNET = {
  cpSwap: "JBguvgwdAn4RexixPqBu8y4hfMzRZi3hm5y5oisnyEzR",
  launch: "7qWhkFQxe58ojmUSUwDh24rFtjmJdscGnp5AUM37SGNa",
  lock: "CtyMoAv9sD1YycnAnqe35ifJfW4QxvNV96BXvczBEJjJ",
  airdrop: "7XCpJvdyuqa1MKNnMazeSC7Qqw7MgBYsaWKKd7YKMg6Y",
  split: "G8R846EdtZszS8b3uWgVSpycovnzCWkXGYiTxY8vy3gp",
} as const;

/** Gully Oracle (public name Cairn) on Gully Chain Testnet 485590: testnet, not audited, all five signers are Gully Labs' own. */
export const GULLY_ORACLE_TESTNET = {
  council: "0xE8efAE157A8523639C0FCb0147aD86636D36a2df",
  batcher: "0xcd294B4406f76B360f5CEf7765c3bcef095FEF01",
  feeds: {
    "ETH / USD": "0xb55b79B62BA01A40950993bfc8a77bE1E6b31a29",
    "BTC / USD": "0x00dD2a44a1702Fb91C40fc0f924999353f1E97fD",
    "USDC / USD": "0x46312F78F7B1886D82D2b30aB181BB9EDf140f10",
    "HYPE / USD": "0x11CE7D132c501711788EFf1490F935f2617a0c14",
  },
} as const;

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
  // shapes below match gully-mcp c6b4752 (checked 2026-11-23): chains[] with contracts map; results[] with description + slug
  get_gully_core_addresses: (a) => {
    const chains = [{ chainId: 485590, network: "Gully Chain Testnet", contracts: { FeeController: SAMPLE_CONTRACT } }];
    const solana = [{ family: "solana", cluster: "devnet", kind: "devnet", audited: false, programs: { ...GULLY_CORE_SOLANA_DEVNET } }];
    if (a.family === "solana") return { chains: [], solana };
    return a.chainId || a.family === "evm" ? { chains } : { chains, solana };
  },
  // shape matches gully-mcp 0.1.1 get_price_feeds; prices are samples, the addresses are the public testnet record
  get_price_feeds: () => ({
    product: "Gully Oracle", publicName: "Cairn", audited: false, decimals: 8, council: GULLY_ORACLE_TESTNET.council, batcher: GULLY_ORACLE_TESTNET.batcher,
    signers: { count: 5, threshold: 3, operator: "Gully Labs runs all five signers" },
    feeds: Object.entries(GULLY_ORACLE_TESTNET.feeds).map(([pair, address]) => ({ pair, address, status: "not_read" })),
  }),
  search_docs: () => ({
    results: [
      { title: "Fees", description: "What Gully charges outside builders on Gully Core: a flat 0.30% of every trade.", url: "https://docs.gullycore.xyz/fees/", slug: "fees" },
      { title: "Create a Gully Core app", description: "npx @gullylabs/create-core-app", url: "https://docs.gullycore.xyz/create-app/", slug: "create-app" },
    ],
  }),
  resolve_name: () => ({ name: "sample.gully", address: SAMPLE_TOKEN }),
  security_scan_summary: () => ({ passed: ["no honeypot sell-back"], flags: ["owner can pause"], note: "Checks you ran, not an audit." }),
};
