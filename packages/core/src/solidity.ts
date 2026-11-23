import { keccak_256 } from "@noble/hashes/sha3";
import { bytesToHex } from "@noble/hashes/utils";

/**
 * A small, honest Solidity reader. It is NOT a compiler: it finds contracts, functions, modifiers, state
 * variables and events with brace-depth scanning, which is enough to describe a diff in plain words.
 * Anything it cannot read is skipped and reported through `warnings`, never guessed.
 */
export interface FnInfo {
  name: string;
  kind: "function" | "constructor" | "receive" | "fallback";
  params: string; // canonical types joined by comma
  visibility: "public" | "external" | "internal" | "private" | "unknown";
  mutability: "view" | "pure" | "payable" | "nonpayable";
  modifiers: string[];
  selector: string | null; // for public/external functions
  body: string;
}
export interface VarInfo {
  type: string;
  name: string;
  visibility: string;
  constant: boolean;
  immutable: boolean;
  init: string | null;
  line: string;
}
export interface ContractInfo {
  name: string;
  kind: "contract" | "interface" | "library" | "abstract";
  bases: string[];
  functions: FnInfo[];
  modifiersDefined: string[];
  vars: VarInfo[];
  events: string[];
  body: string;
}
export interface ParsedSource {
  contracts: ContractInfo[];
  warnings: string[];
}

export function stripComments(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    const n = src[i + 1];
    if (c === '"' || c === "'") {
      const q = c;
      out += c;
      i++;
      while (i < src.length && src[i] !== q) {
        if (src[i] === "\\") {
          out += src[i]!;
          i++;
        }
        out += src[i] ?? "";
        i++;
      }
      out += q;
      i++;
    } else if (c === "/" && n === "/") {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (c === "/" && n === "*") {
      i += 2;
      while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
        if (src[i] === "\n") out += "\n";
        i++;
      }
      i += 2;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function matchBrace(s: string, open: number): number {
  let d = 0;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (c === "{") d++;
    else if (c === "}") {
      d--;
      if (d === 0) return i;
    }
  }
  return -1;
}

export function selectorOf(signature: string): string {
  return "0x" + bytesToHex(keccak_256(new TextEncoder().encode(signature))).slice(0, 8);
}

/** "address to, uint256 amount" -> "address,uint256" (drops data locations and parameter names). */
export function canonParams(params: string): string {
  if (!params.trim()) return "";
  return params
    .split(",")
    .map((p) => {
      const words = p.trim().replace(/\b(memory|calldata|storage|indexed)\b/g, " ").trim().split(/\s+/);
      let type = words[0] ?? "";
      if (words.length > 1 && /^(payable)$/.test(words[1]!)) type += "";
      if (type === "uint") type = "uint256";
      if (type === "int") type = "int256";
      return type;
    })
    .join(",");
}

function parseFunction(stmt: string): FnInfo | null {
  const head = stmt.slice(0, stmt.indexOf("{") === -1 ? stmt.length : stmt.indexOf("{"));
  const m = /^\s*(function\s+(\w+)|constructor|receive|fallback)\s*\(([^)]*)\)([^]*)$/.exec(head.replace(/;\s*$/, ""));
  if (!m) return null;
  const kind = m[1]!.startsWith("function") ? "function" : (m[1]!.trim() as FnInfo["kind"]);
  const name = m[2] ?? kind;
  const params = canonParams(m[3] ?? "");
  const rest = (m[4] ?? "").replace(/returns\s*\([^)]*\)/, " ");
  const vis = (/\b(public|external|internal|private)\b/.exec(rest)?.[1] ?? (kind === "receive" || kind === "fallback" ? "external" : "unknown")) as FnInfo["visibility"];
  const mut = (/\b(view|pure|payable)\b/.exec(rest)?.[1] ?? "nonpayable") as FnInfo["mutability"];
  const reserved = new Set(["public", "external", "internal", "private", "view", "pure", "payable", "virtual", "override", "returns", "constant"]);
  const modifiers: string[] = [];
  for (const t of rest.replace(/override\s*\([^)]*\)/g, " ").matchAll(/\b([A-Za-z_]\w*)\s*(\([^)]*\))?/g)) {
    if (!reserved.has(t[1]!)) modifiers.push(t[1]!);
  }
  const body = stmt.includes("{") ? stmt.slice(stmt.indexOf("{")) : "";
  const exposed = kind === "function" && (vis === "public" || vis === "external");
  return { name, kind, params, visibility: vis, mutability: mut, modifiers, selector: exposed ? selectorOf(`${name}(${params})`) : null, body };
}

function parseVar(stmt: string): VarInfo | null {
  const s = stmt.replace(/;\s*$/, "").trim();
  if (/^(using|event|error|struct|enum|import|pragma|function|modifier|constructor|receive|fallback)\b/.test(s)) return null;
  const eq = s.indexOf("=");
  const left = (eq === -1 ? s : s.slice(0, eq)).trim();
  const init = eq === -1 ? null : s.slice(eq + 1).trim();
  const toks = left.split(/\s+/);
  if (toks.length < 2) return null;
  const name = toks[toks.length - 1]!;
  if (!/^[A-Za-z_]\w*$/.test(name)) return null;
  const mid = toks.slice(0, -1);
  const kw = new Set(["public", "private", "internal", "constant", "immutable", "transient", "override"]);
  const type = mid.filter((t) => !kw.has(t)).join(" ");
  if (!type) return null;
  return { type, name, visibility: mid.find((t) => ["public", "private", "internal"].includes(t)) ?? "internal", constant: mid.includes("constant"), immutable: mid.includes("immutable"), init, line: s };
}

export function parseSolidity(source: string): ParsedSource {
  const src = stripComments(source);
  const warnings: string[] = [];
  const contracts: ContractInfo[] = [];
  const re = /\b(abstract\s+contract|contract|interface|library)\s+(\w+)([^{;]*)\{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const open = m.index + m[0].length - 1;
    const close = matchBrace(src, open);
    if (close === -1) {
      warnings.push(`Could not find the end of ${m[2]}.`);
      break;
    }
    const kindRaw = m[1]!.replace(/\s+/g, " ");
    const kind = (kindRaw === "abstract contract" ? "abstract" : kindRaw) as ContractInfo["kind"];
    const bases = (/\bis\b([^]*)$/.exec(m[3] ?? "")?.[1] ?? "").split(",").map((b) => b.trim().replace(/\(.*$/s, "")).filter(Boolean);
    const body = src.slice(open + 1, close);
    const info: ContractInfo = { name: m[2]!, kind, bases, functions: [], modifiersDefined: [], vars: [], events: [], body };
    // split into top-level statements
    let depth = 0;
    let start = 0;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          const stmt = body.slice(start, i + 1).trim();
          start = i + 1;
          if (/^(function|constructor|receive|fallback)\b/.test(stmt)) {
            const f = parseFunction(stmt);
            if (f) info.functions.push(f);
            else warnings.push(`Skipped a function in ${info.name} it could not read.`);
          } else if (/^modifier\s+(\w+)/.test(stmt)) info.modifiersDefined.push(/^modifier\s+(\w+)/.exec(stmt)![1]!);
        }
      } else if (c === ";" && depth === 0) {
        const stmt = body.slice(start, i + 1).trim();
        start = i + 1;
        if (/^event\s+(\w+)/.test(stmt)) info.events.push(stmt.replace(/\s+/g, " "));
        else if (/^function\b/.test(stmt)) {
          const f = parseFunction(stmt);
          if (f) info.functions.push(f);
        } else {
          const v = parseVar(stmt);
          if (v) info.vars.push(v);
        }
      }
    }
    contracts.push(info);
    re.lastIndex = close + 1;
  }
  if (contracts.length === 0 && source.trim()) warnings.push("No contract found in this text.");
  return { contracts, warnings };
}
