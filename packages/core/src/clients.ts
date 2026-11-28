import { CHAINS, TOOL_NAMES, type ToolClient, type ToolEnvelope, type ToolName } from "./tools";
import { FIXTURES } from "./fixtures";

const fail = (tool: string, code: string, message: string, hint?: string): ToolEnvelope => ({ ok: false, tool, error: { code, message, hint } });

/** Offline client for tests, demos and `--offline`. Every answer carries the note that it is a fixture. */
export class FixtureClient implements ToolClient {
  readonly kind = "fixture" as const;
  async call<T = unknown>(name: ToolName, args: Record<string, unknown> = {}): Promise<ToolEnvelope<T>> {
    const f = FIXTURES[name];
    if (!f) return fail(name, "not_available", `No fixture for ${name}.`) as ToolEnvelope<T>;
    return { ok: true, tool: name, source: "fixture", notes: ["Offline sample data, not a live read."], data: f(args) as T };
  }
}

/**
 * Adapter over the gully-mcp library: `createRunner(cfg?, {fetch?})` returns `{ call(name, args?), tools }` (gully-mcp c6b4752).
 * call() answers an MCP result: `{content:[{type:"text", text: JSON}], isError?}`; the text is the envelope
 * `{ok, tool, network, source, notes, data}` or `{ok:false, tool, error:{code, message, hint?}}`, or a truncation notice
 * `{truncated:true, note, preview}` over the size cap. We parse that text into our ToolEnvelope.
 */
export function envelopeFromMcpResult(name: string, r: any): ToolEnvelope {
  const text = r?.content?.find?.((c: any) => c?.type === "text")?.text;
  let j: any;
  try {
    j = JSON.parse(String(text));
  } catch {
    return fail(name, "upstream_error", "The tool layer sent an unreadable answer.");
  }
  if (j?.truncated) return fail(name, "too_large", String(j.note ?? "Result too large."), "Ask for a smaller range or limit.");
  if (r?.isError || j?.ok === false) return fail(name, String(j?.error?.code ?? "upstream_error"), String(j?.error?.message ?? "The tool failed.").slice(0, 400), j?.error?.hint);
  return { ok: true, tool: name, network: j.network, source: j.source, notes: j.notes, data: j.data };
}

// A real dynamic import even when this file is compiled to CommonJS (gully-mcp is ESM-only).
const dynImport = new Function("m", "return import(m)") as (m: string) => Promise<any>;

export async function loadMcpClient(moduleName = "@gullylabs/mcp", opts: { fetch?: typeof fetch } = {}): Promise<ToolClient | null> {
  try {
    const mod: any = await dynImport(moduleName);
    if (typeof mod.createRunner !== "function") return null;
    const runner = mod.createRunner(undefined, opts.fetch ? { fetch: opts.fetch } : {});
    return {
      kind: "mcp-library",
      async call<T>(name: ToolName, args?: Record<string, unknown>) {
        return envelopeFromMcpResult(name, await runner.call(name, args ?? {})) as ToolEnvelope<T>;
      },
    };
  } catch {
    return null;
  }
}

export interface DirectOptions {
  rpcBase?: string;
  rpcProject?: string;
  sourcifyUrl?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Minimal built-in client: chain list, native balance, transaction, Sourcify source. Everything else answers
 * `not_available` with a hint to install gully-mcp. The key is only sent to the Gully RPC host.
 */
export class DirectClient implements ToolClient {
  readonly kind = "direct" as const;
  constructor(private o: DirectOptions = {}) {}
  private get f() {
    return this.o.fetchImpl ?? fetch;
  }
  private async json(url: string, init?: RequestInit, auth = false): Promise<any> {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), this.o.timeoutMs ?? 10_000);
    try {
      const headers: Record<string, string> = { accept: "application/json", "content-type": "application/json" };
      if (auth && this.o.apiKey) headers.authorization = `Bearer ${this.o.apiKey}`;
      const r = await this.f(url, { ...init, headers, signal: ctl.signal, redirect: "error" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } finally {
      clearTimeout(t);
    }
  }
  private rpc(chainId: number, method: string, params: unknown[]) {
    const base = (this.o.rpcBase ?? "https://rpc.gullyrpc.xyz").replace(/\/+$/, "");
    return this.json(`${base}/${this.o.rpcProject ?? "gullychain"}/evm/${chainId}`, { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }, true).then((r) => {
      if (r.error) throw new Error(String(r.error.message ?? "RPC error").slice(0, 200));
      return r.result;
    });
  }
  async call<T = unknown>(name: ToolName, args: Record<string, unknown> = {}): Promise<ToolEnvelope<T>> {
    const chainId = Number(args.chainId ?? 485590);
    try {
      switch (name) {
        case "chain_info":
          return { ok: true, tool: name, data: { chains: CHAINS } as T, source: "built-in" };
        case "get_balance": {
          const wei = BigInt(await this.rpc(chainId, "eth_getBalance", [String(args.address), "latest"]));
          return { ok: true, tool: name, network: { chainId }, source: "rpc.gullyrpc.xyz", data: { address: args.address, wei: wei.toString(), native: Number(wei) / 1e18 } as T };
        }
        case "get_transaction": {
          const [tx, receipt] = await Promise.all([this.rpc(chainId, "eth_getTransactionByHash", [args.hash]), this.rpc(chainId, "eth_getTransactionReceipt", [args.hash])]);
          if (!tx) return fail(name, "not_found", "No such transaction on that chain.") as ToolEnvelope<T>;
          return { ok: true, tool: name, network: { chainId }, source: "rpc.gullyrpc.xyz", data: { tx, receipt } as T };
        }
        case "get_contract_source": {
          const base = (this.o.sourcifyUrl ?? "https://verify.gullychain.xyz").replace(/\/+$/, "");
          const r = await this.json(`${base}/v2/contract/${chainId}/${args.address}?fields=abi,compilation,match,sources`);
          return { ok: true, tool: name, network: { chainId }, source: "verify.gullychain.xyz", data: r as T };
        }
        default:
          return fail(name, "not_available", `${name} needs the gully-mcp tool layer.`, "Install @gullylabs/mcp next to this tool, or use the hosted Gully AI.") as ToolEnvelope<T>;
      }
    } catch (e) {
      return fail(name, "upstream_error", `Could not read it: ${String((e as Error).message).slice(0, 120)}`, "Check the network and the chain id.") as ToolEnvelope<T>;
    }
  }
}

/** Best available client: gully-mcp library, else direct. */
export async function defaultClient(opts: DirectOptions & { offline?: boolean } = {}): Promise<ToolClient> {
  if (opts.offline) return new FixtureClient();
  return (await loadMcpClient()) ?? new DirectClient(opts);
}
export { TOOL_NAMES };
