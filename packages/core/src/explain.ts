import { detect, type Detected } from "./detect";
import { DEFAULT_CHAIN, type ToolClient, type ToolEnvelope } from "./tools";
import { parseSolidity, selectorOf, canonParams } from "./solidity";
import { ask, type AskOptions, type AskResult } from "./ask";

export interface Facts {
  kind: Detected["kind"];
  title: string;
  lines: string[];
  data: Record<string, unknown>;
  notes: string[];
  source: string;
}

/** Plain list of what an ABI exposes. Deterministic: no model involved. */
export function describeAbi(abi: any[]): string[] {
  const out: string[] = [];
  for (const x of abi) {
    if (x.type === "function") {
      const params = canonParams((x.inputs ?? []).map((i: any) => i.type).join(","));
      const sig = `${x.name}(${params})`;
      const kind = x.stateMutability === "view" || x.stateMutability === "pure" ? "reads" : x.stateMutability === "payable" ? "changes state and accepts native coin" : "changes state";
      out.push(`${sig} ${selectorOf(sig)}: ${kind}`);
    } else if (x.type === "event") out.push(`event ${x.name}(${(x.inputs ?? []).map((i: any) => i.type).join(",")})`);
  }
  return out;
}

/** Collect the facts for an input from the tool layer (and local parsers). Never throws for a failing tool: it records a note. */
export async function gatherFacts(input: string, client: ToolClient, opts: { chainId?: number } = {}): Promise<Facts> {
  const d = detect(input);
  const chainId = opts.chainId ?? DEFAULT_CHAIN;
  const notes: string[] = [];
  const data: Record<string, unknown> = {};
  const lines: string[] = [];
  const pull = async (key: string, name: Parameters<ToolClient["call"]>[0], args: Record<string, unknown>) => {
    const env: ToolEnvelope = await client.call(name, args);
    if (env.ok) {
      data[key] = env.data;
      for (const n of env.notes ?? []) if (!notes.includes(n)) notes.push(n);
    } else notes.push(`${name}: ${env.error?.message ?? "not available"}`);
    return env.ok ? env.data : undefined;
  };
  let title = "Text";
  if (d.kind === "tx") {
    title = `Transaction ${d.value.slice(0, 10)}...`;
    const e: any = await pull("explain", "explain_transaction", { chainId, hash: d.value });
    const t: any = await pull("transaction", "get_transaction", { chainId, hash: d.value });
    if (e?.summary) lines.push(String(e.summary));
    const status = e?.status ?? (t?.receipt?.status === "0x1" ? "success" : t?.receipt ? "failed" : undefined);
    if (status) lines.push(`Status: ${status}`);
    for (const c of e?.calls ?? []) lines.push(`Call: ${c.function ?? "unknown"} on ${c.to ?? "?"}`);
  } else if (d.kind === "address") {
    title = `Address ${d.value.slice(0, 8)}...${d.value.slice(-4)}`;
    const src: any = await pull("source", "get_contract_source", { chainId, address: d.value });
    const tok: any = await pull("token", "get_token", { chainId, address: d.value });
    await pull("balance", "get_balance", { chainId, address: d.value });
    if (src?.name) lines.push(`Verified source: ${src.name} (${src.match ?? "match unknown"})`);
    else lines.push("No verified source was found for this address on this chain.");
    if (Array.isArray(src?.abi)) for (const l of describeAbi(src.abi).slice(0, 25)) lines.push(`  ${l}`);
    if (tok?.symbol) lines.push(`Token: ${tok.symbol} ${tok.marketCap ?? ""} ${tok.thin ? "(Thin: low liquidity)" : ""}`.trim());
  } else if (d.kind === "abi") {
    title = "ABI";
    lines.push(...describeAbi(d.value as any[]).slice(0, 40));
  } else if (d.kind === "solidity") {
    title = "Solidity source";
    const p = parseSolidity(d.value);
    for (const c of p.contracts) {
      lines.push(`${c.kind} ${c.name}${c.bases.length ? " is " + c.bases.join(", ") : ""}`);
      for (const f of c.functions.filter((f) => f.selector)) lines.push(`  ${f.name}(${f.params}) ${f.selector} ${f.visibility} ${f.mutability}${f.modifiers.length ? " [" + f.modifiers.join(", ") + "]" : ""}`);
    }
    notes.push(...p.warnings);
  } else lines.push("Not a transaction hash, address, ABI or Solidity source.");
  return { kind: d.kind, title, lines, data, notes, source: client.kind };
}

export interface ExplainResult {
  facts: Facts;
  ai?: AskResult;
  aiError?: string;
}
/** Facts first (deterministic), then optionally a plain-words explanation from Gully AI built on those facts only. */
export async function explain(input: string, client: ToolClient, o: { chainId?: number; useAi?: boolean; askOptions?: AskOptions } = {}): Promise<ExplainResult> {
  const facts = await gatherFacts(input, client, o);
  if (!o.useAi || facts.kind === "text") return { facts };
  try {
    const ai = await ask(
      { question: "Explain this in plain words for a developer. Say what it does, who can change it, and what you could not check.", context: [{ label: facts.title, body: facts.lines.join("\n") + "\n" + JSON.stringify(facts.data).slice(0, 6000) }] },
      o.askOptions,
    );
    return { facts, ai };
  } catch (e) {
    return { facts, aiError: (e as Error).message };
  }
}
