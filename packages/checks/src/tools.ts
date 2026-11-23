import crypto from "node:crypto";
import http from "node:http";
import type { Finding, Rule, SourceFile } from "./types";
import { mk } from "./util";

// ================================================================ Gully Multisig: Transaction Builder batch validator
export const MULTISIG_CHAINS: Record<string, string> = { "485590": "Gully Chain Testnet", "99901": "Kinetiq Elysium", "6714": "Anubis", "4663": "Robinhood Chain" };
const ADDR = /^0x[0-9a-fA-F]{40}$/;
const ZERO = /^0x0{40}$/;
const RISKY_SELECTORS: Record<string, string> = {
  "0xf2fde38b": "transferOwnership(address)",
  "0x3659cfe6": "upgradeTo(address)",
  "0x4f1ef286": "upgradeToAndCall(address,bytes)",
  "0x715018a6": "renounceOwnership()",
  "0x095ea7b3": "approve(address,uint256)",
  "0xe19a9dd9": "setGuard(address)",
  "0x0d582f13": "addOwnerWithThreshold(address,uint256)",
  "0xf8dc5dd9": "removeOwner(address,address,uint256)",
};
export interface BatchIssue {
  severity: "info" | "attention" | "look-closely";
  where: string;
  message: string;
}
/** Validate Transaction Builder JSON (the file the app imports/exports). Pure: reads nothing but the text. */
export function validateSafeBatch(text: string): { ok: boolean; issues: BatchIssue[]; txCount: number } {
  const issues: BatchIssue[] = [];
  const add = (severity: BatchIssue["severity"], where: string, message: string) => issues.push({ severity, where, message });
  let j: any;
  try {
    j = JSON.parse(text);
  } catch {
    return { ok: false, issues: [{ severity: "look-closely", where: "file", message: "Not valid JSON." }], txCount: 0 };
  }
  if (typeof j?.chainId !== "string" || !/^\d+$/.test(j.chainId)) add("look-closely", "chainId", "chainId must be a decimal string, for example \"485590\".");
  else if (!MULTISIG_CHAINS[j.chainId]) add("attention", "chainId", `Chain ${j.chainId} is not one of the Gully Multisig chains (${Object.entries(MULTISIG_CHAINS).map(([k, v]) => `${k} ${v}`).join(", ")}).`);
  if (!j?.version) add("info", "version", "No version field (Transaction Builder writes \"1.0\").");
  if (!Array.isArray(j?.transactions) || j.transactions.length === 0) return { ok: false, issues: [...issues, { severity: "look-closely", where: "transactions", message: "No transactions in the batch." }], txCount: 0 };
  if (j.transactions.length > 100) add("attention", "transactions", `${j.transactions.length} transactions in one batch: large batches can exceed the block gas limit when executed.`);
  j.transactions.forEach((t: any, i: number) => {
    const w = `transactions[${i}]`;
    if (typeof t?.to !== "string" || !ADDR.test(t.to)) add("look-closely", `${w}.to`, "to must be a 0x address (42 characters).");
    else if (ZERO.test(t.to)) add("look-closely", `${w}.to`, "to is the zero address.");
    if (typeof t?.value !== "string" || !/^\d+$/.test(t.value)) add("look-closely", `${w}.value`, "value must be a decimal string in wei, for example \"0\".");
    const data = t?.data;
    if (data !== null && data !== undefined) {
      if (typeof data !== "string" || !/^0x([0-9a-fA-F]{2})*$/.test(data)) add("look-closely", `${w}.data`, "data must be 0x followed by whole bytes (an even number of hex characters), or null.");
      else if (data.length > 2 && data.length < 10) add("look-closely", `${w}.data`, "data is shorter than a 4-byte function selector.");
      else if (data.length >= 10) {
        const risky = RISKY_SELECTORS[data.slice(0, 10).toLowerCase()];
        if (risky) add("attention", `${w}.data`, `Calls ${risky}: confirm it is intended, and who ends up in control.`);
      }
    }
    if ((data === null || data === undefined || data === "0x") && t?.value === "0") add("info", w, "No data and no value: this transaction does nothing.");
    if (t?.contractMethod && Array.isArray(t.contractMethod.inputs) && t.contractInputsValues && Object.keys(t.contractInputsValues).length !== t.contractMethod.inputs.length) add("attention", `${w}.contractInputsValues`, "The number of input values does not match the method inputs.");
  });
  if (!j?.meta?.name) add("info", "meta.name", "Give the batch a name so signers know what they approve.");
  return { ok: !issues.some((x) => x.severity === "look-closely"), issues, txCount: j.transactions.length };
}
export const multisigRule: Rule = (f: SourceFile) => {
  if (!/\.json$/i.test(f.path) || !/"transactions"\s*:/.test(f.text) || !/"chainId"\s*:/.test(f.text)) return [];
  const r = validateSafeBatch(f.text);
  return r.issues.map((i): Finding => mk("multisig", "multisig.batch", i.severity, f, null, `Batch ${i.where}`, i.message));
};

// ================================================================ Gully Core: airdrop CSV validator (500 holders)
export const AIRDROP_MAX_RECIPIENTS = 500; // owner decision 2026-11-23; matches gully-core-sdk feat/airdrop-product-limit (not yet on npm), ported here
export interface AirdropIssue {
  line: number;
  message: string;
}
export interface AirdropCheck {
  recipients: number;
  uniqueRecipients: number;
  totalBaseUnits: bigint;
  issues: AirdropIssue[];
  ok: boolean;
}
function parseAmountExact(text: string, decimals: number): bigint | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(text.trim());
  if (!m) return null;
  const frac = m[2] ?? "";
  if (frac.length > decimals) return null;
  return BigInt(m[1]! + frac.padEnd(decimals, "0"));
}
/** CSV `address,amount` (header optional, `#` comments allowed). Exact decimal amounts, no floats, duplicates reported, max 500 rows. */
export function checkAirdropCsv(csv: string, opts: { decimals?: number; max?: number } = {}): AirdropCheck {
  const decimals = opts.decimals ?? 18;
  const max = opts.max ?? AIRDROP_MAX_RECIPIENTS;
  const issues: AirdropIssue[] = [];
  const seen = new Map<string, number>();
  let rows = 0;
  let total = 0n;
  csv.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.startsWith("#")) return;
    const parts = line.split(/[,;\t]/).map((s) => s.trim().replace(/^"|"$/g, ""));
    if (rows === 0 && !/^0x/i.test(parts[0] ?? "") && /address|wallet/i.test(parts[0] ?? "")) {
      rows = 0;
      return;
    }
    rows++;
    const [addr, amt] = parts;
    if (parts.length < 2) return void issues.push({ line: i + 1, message: "Expected two columns: address,amount." });
    if (!ADDR.test(addr ?? "")) return void issues.push({ line: i + 1, message: "Not a 0x address (42 characters)." });
    if (ZERO.test(addr!)) issues.push({ line: i + 1, message: "Zero address cannot claim." });
    const v = parseAmountExact(amt ?? "", decimals);
    if (v === null) return void issues.push({ line: i + 1, message: `Amount must be a plain decimal with at most ${decimals} decimals (no commas, no exponent).` });
    if (v === 0n) issues.push({ line: i + 1, message: "Amount is zero." });
    const k = addr!.toLowerCase();
    if (seen.has(k)) issues.push({ line: i + 1, message: `Duplicate of line ${seen.get(k)}: merge the amounts into one row.` });
    else seen.set(k, i + 1);
    total += v;
  });
  if (rows === 0) issues.push({ line: 0, message: "No recipients found." });
  if (rows > max) issues.push({ line: 0, message: `${rows} recipients is over the ${max} limit for one airdrop. Split it or use the SDK for bigger lists.` });
  return { recipients: rows, uniqueRecipients: seen.size, totalBaseUnits: total, issues, ok: issues.length === 0 };
}

// ================================================================ Gully Pay: signing + local webhook tester (throwaway secrets only)
export function payTimestampedSignature(secret: string, body: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
}
export function payPlainSignature(secret: string, body: string): string {
  return crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
}
/** Receiver-side check exactly as documented by Gully Pay (docs/webhooks): v1 matches, |now - t| <= 300 s. */
export function verifyPayTimestamped(header: string | undefined, body: string, secret: string, now = Math.floor(Date.now() / 1000), toleranceS = 300): { ok: boolean; reason?: string } {
  if (!header) return { ok: false, reason: "missing header" };
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.trim().split("=", 2)));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !/^[0-9a-f]{64}$/.test(parts.v1 ?? "")) return { ok: false, reason: "malformed header" };
  if (Math.abs(now - t) > toleranceS) return { ok: false, reason: "timestamp outside the 5 minute window" };
  const exp = Buffer.from(crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex"), "hex");
  const got = Buffer.from(parts.v1!, "hex");
  return exp.length === got.length && crypto.timingSafeEqual(exp, got) ? { ok: true } : { ok: false, reason: "signature mismatch" };
}
/** Headers Gully Pay sends with a delivery, for local tests. The secret is whatever throwaway string you pass. */
export function buildPayDelivery(secret: string, event: { id: string; type: string; data: unknown }, t?: number) {
  const body = JSON.stringify({ ...event, created: new Date((t ?? Math.floor(Date.now() / 1000)) * 1000).toISOString() });
  return { body, headers: { "content-type": "application/json", "x-gullypay-event": event.type, "x-gullypay-event-id": event.id, "x-gullypay-signature": payPlainSignature(secret, body), "x-gullypay-timestamped-signature": payTimestampedSignature(secret, body, t), "x-gullypay-attempt": "1" } };
}
/** POST a signed sample event to YOUR local handler. Refuses anything but localhost so a real endpoint is never hit. */
export async function sendLocalWebhook(url: string, secret: string, type = "checkout.session.completed", f: typeof fetch = fetch): Promise<{ status: number; text: string }> {
  const u = new URL(url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)) throw new Error("The webhook tester only posts to localhost.");
  const d = buildPayDelivery(secret, { id: crypto.randomUUID(), type, data: { object: { object: "checkout.session", id: "test_session", status: "completed", amount: 4999, currency: "USD", clientReferenceId: "order_test" } } });
  const r = await f(url, { method: "POST", headers: d.headers, body: d.body, redirect: "error" });
  return { status: r.status, text: (await r.text()).slice(0, 400) };
}
/** A tiny local receiver that verifies deliveries and prints the verdict: for pointing a tunnel or a script at. Binds to 127.0.0.1. */
export function startLocalReceiver(secret: string, onEvent: (r: { ok: boolean; reason?: string; type?: string }) => void, port = 0): Promise<{ port: number; close: () => void }> {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c) => chunks.push(c));
      req.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf8");
        const v = verifyPayTimestamped(req.headers["x-gullypay-timestamped-signature"] as string | undefined, body, secret);
        let type: string | undefined;
        try {
          type = JSON.parse(body).type;
        } catch {
          /* not json */
        }
        onEvent({ ...v, type });
        res.statusCode = v.ok ? 200 : 400;
        res.end(v.ok ? "ok" : v.reason);
      });
    });
    srv.listen(port, "127.0.0.1", () => resolve({ port: (srv.address() as any).port, close: () => srv.close() }));
  });
}

// ================================================================ Swoop postback: sign and verify (X-Gully-* headers)
export function swoopPostbackSignature(secret: string, timestamp: number | string, nonce: string, rawBody: string): string {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${nonce}.${rawBody}`).digest("hex");
}
export function verifySwoopPostback(h: { signature?: string; timestamp?: string; nonce?: string }, rawBody: string, secret: string, now = Math.floor(Date.now() / 1000), seenNonces?: Set<string>): { ok: boolean; reason?: string } {
  if (!h.signature || !h.timestamp || !h.nonce) return { ok: false, reason: "missing header" };
  const t = Number(h.timestamp);
  if (!Number.isFinite(t) || Math.abs(now - t) > 300) return { ok: false, reason: "timestamp outside 300 s" };
  if (seenNonces?.has(h.nonce)) return { ok: false, reason: "nonce already used" };
  const exp = Buffer.from(swoopPostbackSignature(secret, h.timestamp, h.nonce, rawBody), "hex");
  let got: Buffer;
  try {
    got = Buffer.from(h.signature, "hex");
  } catch {
    return { ok: false, reason: "bad signature" };
  }
  if (exp.length !== got.length || !crypto.timingSafeEqual(exp, got)) return { ok: false, reason: "signature mismatch" };
  seenNonces?.add(h.nonce);
  return { ok: true };
}
