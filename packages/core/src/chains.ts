/**
 * Chains the live Zayden API reads (GET https://api.askzayden.xyz/v1/explain/chains, read 2026-12-22). `gully chain` always
 * prints the live list; this copy only names chains offline and feeds the settings list. Base is the default.
 */
export const CHAINS = [
  { chainId: 8453, name: "Base", testnet: false },
  { chainId: 1, name: "Ethereum", testnet: false },
  { chainId: 42161, name: "Arbitrum One", testnet: false },
  { chainId: 56, name: "BNB Chain", testnet: false },
  { chainId: 4663, name: "Robinhood Chain", testnet: false },
  { chainId: 99901, name: "Kinetiq Elysium", testnet: false },
  { chainId: 6714, name: "Anubis Network", testnet: false },
  { chainId: 7878787, name: "Morion Testnet", testnet: true },
] as const;
export const DEFAULT_CHAIN = 8453;
