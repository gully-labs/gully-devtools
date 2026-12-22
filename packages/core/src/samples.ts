import type { ChainRow, Explanation, TokenProfile } from "./api";
import { CHAINS } from "./chains";

/** Offline sample answers in the shape of the live Zayden API. The addresses are obvious placeholders, not contracts. */
export const SAMPLE_TOKEN = "0x00000000000000000000000000000000000a11ce";
export const SAMPLE_TX = "0x" + "ab".repeat(32);
export const SAMPLE_CONTRACT = "0x00000000000000000000000000000000000c0de1";

const base = { id: 8453, name: "Base" };
export const SAMPLE = {
  explain: (input: string): Explanation => {
    const tx = input.length === 66;
    return {
      kind: tx ? "tx" : "address",
      chain: base,
      headline: tx ? "Sample: moves 10 SAMPLE tokens on Base" : "Sample: a contract on Base",
      level: "none",
      levelText: "No known risks found by these checks.",
      summary: { text: tx ? "Sample answer. 10 SAMPLE moved from one wallet to another." : "Sample answer. A contract with published source.", source: "template" },
      facts: [
        { key: "tx.method", label: tx ? "Method called" : "Source published", display: tx ? "transfer" : "yes", status: "ok" },
        { key: "contract.ageDays", label: "Contract age", display: "not available", status: "unavailable" },
      ],
      findings: [],
      flows: [],
      links: [],
      sources: ["sample"],
      asOf: "2026-01-01T00:00:00.000Z",
    };
  },
  token: (address: string): TokenProfile => ({
    chain: base,
    address,
    symbol: "SAMPLE",
    name: "Sample Token",
    price: { usdText: "$0.0042" },
    marketCap: { usdText: "$10K MC" },
    ageDays: 31,
    risks: [{ title: "One wallet owns the contract", level: "caution", detail: "Sample line." }],
    notChecked: ["Who holds the supply."],
    levelText: "Some things need a second look.",
  }),
  chains: CHAINS.map((c): ChainRow => ({ id: c.chainId, name: c.name, testnet: c.testnet, served: true, head: null })),
};
