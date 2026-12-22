import { detect, type Detected } from "./detect";
import { DEFAULT_CHAIN } from "./chains";
import type { Explanation, ZaydenClient } from "./api";
import { parseSolidity, selectorOf, canonParams } from "./solidity";

export interface Facts {
  kind: Detected["kind"];
  title: string;
  lines: string[];
  notes: string[];
  /** live = read through the Zayden API. local = worked out on this computer, nothing sent. sample = built-in sample. */
  source: "live" | "local" | "sample";
  data?: Explanation;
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

export function describeSolidity(source: string): { lines: string[]; notes: string[] } {
  const lines: string[] = [];
  const p = parseSolidity(source);
  for (const c of p.contracts) {
    lines.push(`${c.kind} ${c.name}${c.bases.length ? " is " + c.bases.join(", ") : ""}`);
    for (const f of c.functions.filter((f) => f.selector)) lines.push(`  ${f.name}(${f.params}) ${f.selector} ${f.visibility} ${f.mutability}${f.modifiers.length ? " [" + f.modifiers.join(", ") + "]" : ""}`);
  }
  return { lines, notes: [...p.warnings] };
}

/** The API answer as plain lines: the summary, what it checked, what it could not check. */
export function explanationLines(e: Explanation): { lines: string[]; notes: string[] } {
  const lines = [e.summary.text, ""];
  for (const f of e.flows ?? []) if (f.amount) lines.push(`  Moves: ${f.amount} ${f.asset ?? ""}`.trimEnd());
  for (const f of e.facts.filter((f) => f.status === "ok")) lines.push(`  ${f.label}: ${f.display}`);
  const missing = e.facts.filter((f) => f.status !== "ok").map((f) => f.label);
  const notes = missing.length ? [`Not checked: ${missing.join(", ")}.`] : [];
  if (e.links?.[0]) notes.push(`Explorer: ${e.links[0].url}`);
  return { lines, notes };
}

/**
 * What a transaction, address, call data, ABI or Solidity source is. Chain items go to the Zayden API; ABI and Solidity are
 * read on this computer. A transaction is looked up on every served chain unless a chain is given. Throws ApiError.
 */
export async function explain(input: string, client: ZaydenClient, o: { chainId?: number } = {}): Promise<Facts> {
  const d = detect(input);
  if (d.kind === "abi") return { kind: d.kind, title: "ABI", lines: describeAbi(d.value as any[]).slice(0, 40), notes: [], source: "local" };
  if (d.kind === "solidity") return { kind: d.kind, title: "Solidity source", ...describeSolidity(d.value), source: "local" };
  if (d.kind === "text") return { kind: d.kind, title: "Text", lines: ["Not a transaction hash, address, call data, ABI or Solidity source."], notes: [], source: "local" };
  const e = await client.explain(d.kind === "tx" ? { input: d.value, ...(o.chainId ? { chainId: o.chainId } : {}) } : d.kind === "address" ? { input: d.value, chainId: o.chainId ?? DEFAULT_CHAIN } : { data: d.value, chainId: o.chainId ?? DEFAULT_CHAIN });
  return { kind: d.kind, title: e.headline, ...explanationLines(e), source: client.kind, data: e };
}
