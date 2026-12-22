/** Recognise what a piece of text is, so "explain this" does the right thing. Pure and offline. */
export type Detected =
  | { kind: "tx"; value: string }
  | { kind: "address"; value: string }
  | { kind: "calldata"; value: string }
  | { kind: "abi"; value: unknown[] }
  | { kind: "solidity"; value: string }
  | { kind: "text"; value: string };

export const ADDRESS_RE = /0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g;
const TX_RE = /^0x[0-9a-fA-F]{64}$/;
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;

export function detect(input: string): Detected {
  const t = input.trim();
  if (TX_RE.test(t)) return { kind: "tx", value: t };
  if (ADDR_RE.test(t)) return { kind: "address", value: t };
  if (/^0x([0-9a-fA-F]{2}){4,}$/.test(t)) return { kind: "calldata", value: t };
  if (t.startsWith("[") || t.startsWith("{")) {
    try {
      const j = JSON.parse(t);
      const arr = Array.isArray(j) ? j : Array.isArray(j?.abi) ? j.abi : null;
      if (arr && arr.length > 0 && arr.every((x: any) => x && typeof x === "object" && typeof x.type === "string")) return { kind: "abi", value: arr };
    } catch {
      /* not JSON */
    }
  }
  if (/\b(pragma\s+solidity|contract\s+\w+|interface\s+\w+|library\s+\w+)\b/.test(t) && t.includes("{")) return { kind: "solidity", value: t };
  return { kind: "text", value: t };
}

export function findAddresses(text: string, max = 50): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(ADDRESS_RE)) {
    out.add(m[0]);
    if (out.size >= max) break;
  }
  return [...out];
}
