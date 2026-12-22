import { SAMPLE } from "./samples";

/**
 * The one client for chain reads: the public Zayden API (https://docs.askzayden.xyz/api/). No key, read-only.
 *   POST /v1/explain            a transaction, an address, a token or call data in plain words, with the facts behind it
 *   GET  /v1/token/<id>/<addr>  token profile
 *   GET  /v1/explain/chains     chains served, with their latest block
 *   GET  /v1/status             is it up
 */
export const API_BASE = "https://api.askzayden.xyz";
export const USER_AGENT = "gully-devtools/0.2.0";

export class ApiError extends Error {
  constructor(public code: string, message: string, public hint?: string) {
    super(message);
  }
}

export interface Fact {
  key: string;
  label: string;
  display: string;
  status: string;
  note?: string;
}
export interface Explanation {
  kind: string;
  chain: { id: number; name: string } | null;
  headline: string;
  level: string;
  levelText: string;
  summary: { text: string; source: string };
  facts: Fact[];
  findings: { title: string; level: string; detail: string }[];
  flows: { kind?: string; amount?: string; asset?: string; direction?: string }[];
  links: { label: string; url: string }[];
  sources: string[];
  asOf: string;
}
export interface TokenProfile {
  chain: { id: number; name: string };
  address: string;
  symbol: string | null;
  name: string | null;
  price: { usdText?: string; unpriced?: boolean } | null;
  marketCap: { usdText?: string } | null;
  ageDays: number | null;
  powers?: { owner?: { note?: string }; proxy?: { note?: string } | null; verified?: boolean };
  sellTest?: { text?: string };
  risks: { title: string; level: string; detail: string }[];
  notChecked: string[];
  levelText: string;
  links?: { page?: string };
}
export interface ChainRow {
  id: number;
  name: string;
  testnet: boolean;
  served: boolean;
  head: { number: number; ageSec: number } | null;
}
export type ExplainBody = { input: string; chainId?: number } | { data: string; chainId?: number };

export interface ZaydenClient {
  readonly kind: "live" | "sample";
  explain(body: ExplainBody): Promise<Explanation>;
  token(chainId: number, address: string): Promise<TokenProfile>;
  chains(): Promise<ChainRow[]>;
  status(): Promise<{ state: string }>;
}

export interface ClientOptions {
  offline?: boolean;
  base?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class LiveClient implements ZaydenClient {
  readonly kind = "live" as const;
  constructor(private o: ClientOptions = {}) {}

  private async call(path: string, body?: unknown): Promise<any> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), this.o.timeoutMs ?? 45_000);
    try {
      const r = await (this.o.fetchImpl ?? fetch)((this.o.base ?? API_BASE) + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { accept: "application/json", "user-agent": USER_AGENT, ...(body === undefined ? {} : { "content-type": "application/json" }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: ctl.signal,
        redirect: "error",
      });
      const j: any = await r.json().catch(() => null);
      if (!r.ok) throw new ApiError(String(j?.error?.code ?? "upstream_error"), String(j?.error?.message ?? `Zayden answered with an error (${r.status}).`).slice(0, 400));
      if (!j || typeof j !== "object") throw new ApiError("upstream_error", "Zayden sent an unreadable answer.");
      return j;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError("network", (e as Error).name === "AbortError" ? "Zayden did not answer in time." : "Could not reach Zayden.", "Check your network and try again.");
    } finally {
      clearTimeout(timer);
    }
  }
  explain(body: ExplainBody) {
    return this.call("/v1/explain", body) as Promise<Explanation>;
  }
  token(chainId: number, address: string) {
    return this.call(`/v1/token/${chainId}/${address}`) as Promise<TokenProfile>;
  }
  async chains() {
    const j = await this.call("/v1/explain/chains");
    if (!Array.isArray(j.chains)) throw new ApiError("upstream_error", "Zayden sent an unreadable chain list.");
    return j.chains as ChainRow[];
  }
  status() {
    return this.call("/v1/status") as Promise<{ state: string }>;
  }
}

/** Built-in sample answers for tests and `--offline`. Every caller labels them as samples. */
export class SampleClient implements ZaydenClient {
  readonly kind = "sample" as const;
  async explain(body: ExplainBody) {
    return SAMPLE.explain("input" in body ? body.input : body.data);
  }
  async token(_chainId: number, address: string) {
    return SAMPLE.token(address);
  }
  async chains() {
    return SAMPLE.chains;
  }
  async status() {
    return { state: "sample" };
  }
}

export const createClient = (o: ClientOptions = {}): ZaydenClient => (o.offline ? new SampleClient() : new LiveClient(o));

/** Plain lines for a token profile, shared by the terminal and the editor. */
export function tokenLines(t: TokenProfile): string[] {
  const price = t.price?.unpriced || !t.price?.usdText ? "unpriced" : t.price.usdText;
  const out = [`${t.name ?? "Unnamed token"} (${t.symbol ?? "?"}) on ${t.chain.name}`, `Price: ${price}${t.marketCap?.usdText ? `, ${t.marketCap.usdText}` : ""}`];
  if (typeof t.ageDays === "number") out.push(`Age: ${t.ageDays} days`);
  if (t.powers?.owner?.note) out.push(`Owner: ${t.powers.owner.note}`);
  if (t.sellTest?.text) out.push(`Sell test: ${t.sellTest.text}`);
  for (const r of t.risks ?? []) out.push(`${r.level === "high" ? "Warning" : "Check"}: ${r.title}. ${r.detail}`);
  if (t.notChecked?.length) out.push(`Not checked: ${t.notChecked.join(" ")}`);
  return out;
}
