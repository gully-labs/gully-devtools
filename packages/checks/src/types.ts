export const MODULES = ["core", "swoop", "rpc", "pay", "id", "multisig", "web", "secrets"] as const;
export type ModuleId = (typeof MODULES)[number];
export type Severity = "info" | "attention" | "look-closely";

export interface SourceFile {
  path: string; // forward slashes, relative
  text: string;
}
export interface Finding {
  module: ModuleId;
  rule: string; // stable id, e.g. "core.fee-above-cap"
  severity: Severity;
  path: string;
  line: number; // 1-based, 0 when the finding is about the whole file
  title: string;
  /** Plain words. NEVER contains a secret value: secrets are reported by place only. */
  detail: string;
}
export type Rule = (file: SourceFile) => Finding[];

/** What each module does and never does, shown in docs, the editor and the Action summary. */
export const MODULE_INFO: Record<ModuleId, { name: string; does: string; never: string }> = {
  core: { name: "Gully Core", does: "Checks fee values against the manifest rules (0.30% builder fee, 0.40% cap), hook permission bitmaps, hard-coded addresses and sends without a simulation; validates airdrop CSVs (500 holders).", never: "Never sends a transaction, never reads a key, never says a contract is safe or audited." },
  swoop: { name: "Swoop Ads", does: "Checks the tag script (pinned version + SRI), CSP, spot placement on money pages, link previews and UTM, and pay-per-action postback signature handling.", never: "Never loads the tag, never calls Swoop, never approves a campaign." },
  rpc: { name: "Gully RPC and Chain", does: "Flags hard-coded RPC keys in URLs and JSON-RPC calls that may send null for required arguments; gives config snippets for viem, ethers, Hardhat and Foundry.", never: "Never calls an RPC and never prints a key value." },
  pay: { name: "Gully Pay", does: "Checks webhook handlers for missing verification, unsafe compare, replay protection and raw-body use; signs and verifies test webhooks locally.", never: "Never contacts Gully Pay and never uses a real signing secret (tests use a throwaway one you type)." },
  id: { name: "Gully ID", does: "Checks the sign-in SDK is pinned, redirect URIs are exact https, and the CSP allows the SDK.", never: "Never signs anyone in and never reads tokens." },
  multisig: { name: "Gully Multisig", does: "Validates Transaction Builder batch JSON for Gully chains (chain id, addresses, values, calldata).", never: "Never signs, proposes or executes a Safe transaction." },
  web: { name: "Web basics", does: "Flags third-party script tags without integrity (SRI).", never: "Never fetches the script it checks." },
  secrets: { name: "Secrets", does: "Finds private keys, seed phrases, bearer tokens and key-shaped strings, and reports the place only.", never: "Never prints the value it found." },
};

export interface ReviewConfig {
  enabled: boolean;
  modules: ModuleId[];
  /** Paths to skip (simple prefix or *.ext globs). */
  ignore: string[];
}
