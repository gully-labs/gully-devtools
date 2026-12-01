/**
 * The shared tool contract. It mirrors the tool names of gully-mcp (PROJECTS/gully-mcp, src/tools.ts).
 * Every Gully developer tool talks to chains through a ToolClient, never through its own HTTP code, so
 * the CLI, the editor, the GitHub App and the desktop app see the same answers as MCP clients.
 */
export const TOOL_NAMES = [
  "chain_info", "get_balance", "get_transaction", "get_logs", "call_contract", "get_contract_source",
  "get_token", "get_token_holders", "get_trades", "get_account_activity", "get_gully_core_addresses",
  "get_price_feeds", "quote_swap", "resolve_name", "search_docs", "explain_transaction", "security_scan_summary",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

/** gully-mcp wraps every answer in this envelope (src/server.ts runTool). */
export interface ToolEnvelope<T = unknown> {
  ok: boolean;
  tool: string;
  network?: { chainId: number; name?: string };
  source?: string;
  notes?: string[];
  data?: T;
  error?: { code: string; message: string; hint?: string };
}

export interface ToolClient {
  readonly kind: "fixture" | "mcp-library" | "direct";
  call<T = unknown>(name: ToolName, args?: Record<string, unknown>): Promise<ToolEnvelope<T>>;
}

export class ToolError extends Error {
  constructor(public code: string, message: string, public hint?: string) {
    super(message);
  }
}

/** Unwrap an envelope or throw a user-safe error. */
export function unwrap<T>(env: ToolEnvelope<T>): T {
  if (!env.ok) throw new ToolError(env.error?.code ?? "upstream_error", env.error?.message ?? "The tool failed.", env.error?.hint);
  return env.data as T;
}

export const CHAINS = [
  { chainId: 485590, name: "Gully Chain Testnet", testnet: true },
  { chainId: 99901, name: "Kinetiq Elysium", testnet: false },
  { chainId: 6714, name: "Anubis", testnet: false },
  { chainId: 4663, name: "Robinhood Chain", testnet: false },
  { chainId: 8453, name: "Base", testnet: false },
  { chainId: 56, name: "BNB Smart Chain", testnet: false },
] as const;
export const DEFAULT_CHAIN = 485590;
