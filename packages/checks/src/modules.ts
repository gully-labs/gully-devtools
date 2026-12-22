import { parseSolidity } from "@gullylabs/devtools-core";
import type { Finding, Rule } from "./types";
import { ext, isCode, isSol, isTest, isWeb, lineAt, lineIsAllowed, mk, stripCodeComments } from "./util";

// ---------------------------------------------------------------- secrets (never echoes the value)
export const secretsRules: Rule[] = [
  (f) => {
    const out: Finding[] = [];
    if (/(^|\/)\.env(\.example|\.sample|\.template)$/.test(f.path)) return out;
    const rules: [RegExp, string, string][] = [
      [/(["'`])0x[0-9a-fA-F]{64}\1/g, "secrets.hex-32", "A 32-byte hex string is written in quotes. If it is a private key, remove it, rotate it, and load it from the environment."],
      [/^\s*(?:export\s+)?[A-Z0-9_]*(?:PRIVATE_KEY|MNEMONIC|SEED_PHRASE|SECRET_KEY)[A-Z0-9_]*\s*[=:]\s*["']?[^\s"'#]{8,}/gim, "secrets.env-assignment", "A secret-named variable has a value in this file. Keep values out of the repository and rotate this one."],
      [/\bBearer\s+[A-Za-z0-9._~+\/-]{24,}/g, "secrets.bearer", "A bearer token is written in the file. Rotate it and read it from the environment."],
      [/\b(?:sk|gk|gly|rk_live|rk_test)[-_][A-Za-z0-9]{20,}\b/g, "secrets.api-key", "A key-shaped string is written in the file. Rotate it and read it from the environment."],
      [/\b(?:[a-z]{3,8}\s+){11}[a-z]{3,8}\b(?=["'`]\s*[;,)]?\s*$)/gm, "secrets.seed-phrase", "A line of twelve plain words in quotes looks like a seed phrase. If it is one, treat it as exposed."],
    ];
    for (const [re, rule, detail] of rules) {
      for (const m of f.text.matchAll(re)) {
        if (lineIsAllowed(f.text, m.index!)) continue;
        out.push(mk("secrets", rule, "look-closely", f, m.index!, "Possible secret in the file", detail));
      }
    }
    return out;
  },
];

// ---------------------------------------------------------------- web
export const webRules: Rule[] = [
  (f) => {
    if (!isWeb(f.path)) return [];
    const out: Finding[] = [];
    for (const m of f.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'](https?:)?\/\/([^"'\/]+)[^"']*["'][^>]*>/gi)) {
      if (lineIsAllowed(f.text, m.index!)) continue;
      if (/\bintegrity\s*=/i.test(m[0])) continue;
      out.push(mk("web", "web.script-no-sri", "attention", f, m.index!, `Script from ${m[2]} has no integrity attribute`, "Add integrity and crossorigin so a changed file is not run. Pin the file version first."));
    }
    return out;
  },
];

// ---------------------------------------------------------------- core
const FEE_NAME = /(fee|tax)\w*(bps|pips)\b|\b\w*(bps|pips)\w*fee|fee_?bps|feebps|FEE_BPS/i;
const HOOK_BITS = ["beforeInitialize", "afterInitialize", "beforeAddLiquidity", "afterAddLiquidity", "beforeRemoveLiquidity", "afterRemoveLiquidity", "beforeSwap", "afterSwap", "beforeDonate", "afterDonate", "beforeSwapReturnDelta", "afterSwapReturnDelta", "afterAddLiquidityReturnDelta", "afterRemoveLiquidityReturnDelta"];
/** Gully Core CL hook permission bitmap: bit i of the registration bitmap = HOOK_BITS[i] (swoop hook 0x0080 = afterSwap). */
export const HOOK_FLAG_BIT: Record<string, number> = Object.fromEntries(HOOK_BITS.map((n, i) => [n, i]));

export const coreRules: Rule[] = [
  (f) => {
    const out: Finding[] = [];
    const code = isSol(f.path) || isCode(f.path);
    if (!code) return out;
    const text = stripCodeComments(f.text);
    // fee values
    for (const m of text.matchAll(/\b([A-Za-z_]\w*)\s*(?:=|:)\s*(\d{1,6})\b/g)) {
      if (!FEE_NAME.test(m[1]!) || lineIsAllowed(f.text, m.index!)) continue;
      const v = Number(m[2]);
      if (/bps/i.test(m[1]!)) {
        if (v > 40) out.push(mk("core", "core.fee-above-cap", "look-closely", f, m.index!, `${m[1]} = ${v} bps is above the 40 bps cap`, "Gully Core documents a 0.30% (30 bps) builder fee and a 0.40% (40 bps) cap, set by the chain's Safe. Gully's own surfaces (kre8) use their own schedule. Take fee numbers from the manifest."));
        else if (!isSol(f.path)) out.push(mk("core", "core.fee-hardcoded", "info", f, m.index!, `${m[1]} = ${v} is written in code`, "Read the fee from the manifest `fees` block (gullycore.xyz/manifest.json) so it follows the Safe."));
      }
    }
    // hard-coded addresses in app code
    if (!isSol(f.path) && !isTest(f.path)) {
      const addrs = [...text.matchAll(/(["'`])(0x[0-9a-fA-F]{40})\1/g)].filter((m) => !lineIsAllowed(f.text, m.index!));
      if (addrs.length > 0) out.push(mk("core", "core.hardcoded-address", "attention", f, addrs[0]!.index!, `${addrs.length} contract address(es) written in code`, "Read Gully Core addresses from the manifest or the SDK address book so they follow redeploys. Mark intended ones with gully-allow."));
    }
    // writes without simulate
    if (isCode(f.path) && !isTest(f.path) && /\b(writeContract|sendTransaction|\.send\()/.test(text) && !/\b(simulateContract|estimateGas|callStatic|eth_call|staticCall|simulate)/.test(text)) {
      const m = /\b(writeContract|sendTransaction)/.exec(text);
      if (m) out.push(mk("core", "core.no-simulate", "info", f, m.index, "A transaction is sent without a simulation in this file", "Simulate first (simulateContract or an eth_call) so a revert is a message, not a lost fee."));
    }
    return out;
  },
  // hook permission bitmap vs implemented hooks
  (f) => {
    if (!isSol(f.path)) return [];
    const out: Finding[] = [];
    const m = /_hooksRegistrationBitmapFrom\s*\(\s*Permissions\s*\(\s*\{([\s\S]*?)\}\s*\)\s*\)/.exec(stripCodeComments(f.text));
    if (!m) return out;
    const set = new Set([...m[1]!.matchAll(/(\w+)\s*:\s*true/g)].map((x) => x[1]!));
    const parsed = parseSolidity(f.text);
    const fns = new Set(parsed.contracts.flatMap((c) => c.functions.map((x) => x.name)));
    for (const flag of set) {
      if (!(flag in HOOK_FLAG_BIT)) {
        out.push(mk("core", "core.hook-unknown-flag", "attention", f, m.index, `Unknown hook permission ${flag}`, "This name is not a known Gully Core hook permission. Check the spelling against the hook base contract."));
        continue;
      }
      if (!fns.has(flag)) out.push(mk("core", "core.hook-flag-no-function", "look-closely", f, m.index, `Hook permission ${flag} is on but the function is not defined here`, "The pool manager will call a hook function that this file does not implement (it may come from a parent contract: check it)."));
      if (/ReturnDelta/.test(flag)) out.push(mk("core", "core.hook-return-delta", "look-closely", f, m.index, `${flag} lets the hook change the amounts a swap or liquidity change pays`, "Return-delta hooks move user funds. Keep them rare, simulate every path, and have them reviewed."));
    }
    for (const fn of fns) {
      if (fn in HOOK_FLAG_BIT && !set.has(fn)) out.push(mk("core", "core.hook-function-not-registered", "attention", f, m.index, `${fn} is defined but its permission is not turned on`, "The pool manager will never call it. Turn the permission on in the bitmap or remove the function."));
    }
    return out;
  },
];

// ---------------------------------------------------------------- swoop
const SWOOP_DENY = /(^|\/)(checkout|claim|swap|buy|sell|wallet|sign-?in|login|auth|connect|payment|pay|withdraw|deposit|approve|send)(\/|\.|-|_|$)/i;
export const swoopRules: Rule[] = [
  (f) => {
    if (!isWeb(f.path)) return [];
    const out: Finding[] = [];
    const tags = [...f.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']*swoopads\.xyz\/t[^"']*)["'][^>]*>/gi)];
    for (const t of tags) {
      if (lineIsAllowed(f.text, t.index!)) continue;
      const src = t[1]!;
      if (/\/t\.js(\?|$)/.test(src)) out.push(mk("swoop", "swoop.tag-unpinned", "attention", f, t.index!, "Swoop tag loads the floating latest file", "Use the pinned file (https://swoopads.xyz/t/1.1.0.js) with its SRI hash from docs.swoopads.xyz/tag."));
      if (!/\bintegrity\s*=/i.test(t[0]) || !/\bcrossorigin\b/i.test(t[0])) out.push(mk("swoop", "swoop.tag-no-sri", "attention", f, t.index!, "Swoop tag has no integrity and crossorigin attributes", "Copy the exact tag from docs.swoopads.xyz/tag, with integrity (sha384) and crossorigin=\"anonymous\"."));
      if (SWOOP_DENY.test(f.path) && !isTest(f.path)) out.push(mk("swoop", "swoop.deny-page", "look-closely", f, t.index!, "Sponsor unit on a money or sign-in page", "Spots never go on checkout, claim, swap, wallet or sign-in pages. Remove the unit from this page."));
    }
    if (tags.length > 0) {
      for (const m of f.text.matchAll(/http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*content\s*=\s*["']([^"']*)["']/gi)) {
        const csp = m[1]!;
        const script = /script-src([^;]*)/.exec(csp)?.[1] ?? "";
        const frame = /(?:frame-src|child-src|default-src)([^;]*)/.exec(csp)?.[1] ?? "";
        if (script && !/swoopads\.xyz/.test(script)) out.push(mk("swoop", "swoop.csp-script", "attention", f, m.index!, "CSP script-src does not allow swoopads.xyz", "Add https://swoopads.xyz to script-src and frame-src, or the unit will not load."));
        if (frame && !/swoopads\.xyz|https:/.test(frame)) out.push(mk("swoop", "swoop.csp-frame", "attention", f, m.index!, "CSP frame-src does not allow swoopads.xyz", "The unit runs in a sandboxed frame from swoopads.xyz: allow it in frame-src."));
      }
    }
    for (const m of f.text.matchAll(/<iframe\b[^>]*\bsrc\s*=\s*["'][^"']*swoopads\.xyz[^"']*["'][^>]*>/gi)) {
      if (!/\bsandbox\b/i.test(m[0])) out.push(mk("swoop", "swoop.iframe-no-sandbox", "attention", f, m.index!, "Swoop frame has no sandbox attribute", "Use the tag (it sandboxes the unit) or add sandbox=\"allow-scripts\"."));
      if (/sandbox\s*=\s*["'][^"']*allow-same-origin[^"']*allow-scripts|sandbox\s*=\s*["'][^"']*allow-scripts[^"']*allow-same-origin/i.test(m[0])) out.push(mk("swoop", "swoop.sandbox-too-open", "look-closely", f, m.index!, "Sandbox allows scripts and same-origin together", "That pair lets framed code remove its own sandbox. Drop allow-same-origin."));
    }
    for (const m of f.text.matchAll(/href\s*=\s*["'](https?:\/\/(?:www\.)?swoopads\.xyz[^"']*)["']/gi)) {
      if (!/utm_source=/.test(m[1]!) && !/\/(t|docs)\b/.test(m[1]!)) out.push(mk("swoop", "swoop.link-no-utm", "info", f, m.index!, "Link to swoopads.xyz has no utm_source", "Add utm_source (your site), utm_medium and utm_campaign so you can see what works. UTM tags belong only on swoopads.xyz links."));
    }
    return out;
  },
  (f) => {
    if (ext(f.path) !== "html" && ext(f.path) !== "htm") return [];
    if (!/<head[\s>]/i.test(f.text) || !/swoopads\.xyz/.test(f.text)) return [];
    const need = ["og:title", "og:description", "og:image", "twitter:card"].filter((k) => !new RegExp(`(property|name)\\s*=\\s*["']${k}["']`, "i").test(f.text));
    return need.length ? [mk("swoop", "swoop.link-preview", "info", f, null, `Link preview tags missing: ${need.join(", ")}`, "Pages that carry Swoop placements get shared; add Open Graph and Twitter card tags so previews look right.")] : [];
  },
  (f) => {
    if (!isCode(f.path) || isTest(f.path)) return [];
    const out: Finding[] = [];
    const t = f.text;
    const m = /x-gully-signature/i.exec(t);
    if (!m) return out;
    if (!/(timingSafeEqual|compare_digest|ConstantTimeCompare|hash_equals|constant_time_compare)/.test(t)) out.push(mk("swoop", "swoop.postback-unsafe-compare", "look-closely", f, m.index, "Postback signature is not compared in constant time", "Compare the HMAC with timingSafeEqual (Node), hmac.compare_digest (Python) or equivalent."));
    if (!/(x-gully-timestamp)/i.test(t) || !/\b300\b/.test(t)) out.push(mk("swoop", "swoop.postback-no-replay-check", "attention", f, m.index, "Postback has no timestamp window check", "Reject X-Gully-Timestamp more than 300 s from your clock and never accept the same X-Gully-Nonce twice."));
    if (!/(x-gully-event-id)/i.test(t)) out.push(mk("swoop", "swoop.postback-no-dedupe", "info", f, m.index, "Postback is not deduplicated on X-Gully-Event-Id", "Retries carry the same event id: use it as your idempotency key."));
    if (/JSON\.stringify\s*\(\s*req\.body/.test(t)) out.push(mk("swoop", "swoop.postback-parsed-body", "attention", f, m.index, "Signature computed over a re-serialised body", "Verify over the raw request bytes (timestamp.nonce.rawBody), not over JSON.stringify of the parsed body."));
    return out;
  },
];

// ---------------------------------------------------------------- rpc
export const rpcRules: Rule[] = [
  (f) => {
    const out: Finding[] = [];
    if (/\.(lock|min\.js|map)$/.test(f.path)) return out;
    for (const m of f.text.matchAll(/https?:\/\/rpc\.(?:railhaus|gullyrpc)\.xyz\/([A-Za-z0-9_-]+)\/evm\/\d+/g)) { // names-gate: both hosts answer in a user's code
      const seg = m[1]!;
      if (/^(open|gullychain|gully-internal)$/.test(seg) || lineIsAllowed(f.text, m.index!)) continue; // names-gate: keyless project names
      if (/[0-9]/.test(seg) && seg.length >= 16) out.push(mk("rpc", "rpc.key-in-url", "look-closely", f, m.index!, "A Railhaus project key is written in a URL", "Keys belong in the environment, not in code. Rotate it in the portal. The keyless URL is https://rpc.railhaus.xyz/open/evm/<chainId>."));
    }
    for (const m of f.text.matchAll(/[?&](?:api_?key|apikey|key)=([A-Za-z0-9_-]{16,})/gi)) {
      if (!/railhaus|gully/i.test(f.text.slice(Math.max(0, m.index! - 160), m.index!))) continue;
      out.push(mk("rpc", "rpc.key-in-query", "look-closely", f, m.index!, "An API key is written in a query string", "Send keys in a header from the environment and rotate this one."));
    }
    // null required args
    for (const m of f.text.matchAll(/["']?method["']?\s*:\s*["'](eth_getBalance|eth_getTransactionCount|eth_getCode|eth_getStorageAt|eth_call|eth_getTransactionByHash|eth_getTransactionReceipt)["'][\s\S]{0,120}?["']?params["']?\s*:\s*\[\s*(null|undefined)\b/g)) {
      out.push(mk("rpc", "rpc.null-required-arg", "look-closely", f, m.index!, `${m[1]} is called with a null first argument`, "The node answers an error or a wrong value. Validate the address or hash before the call."));
    }
    for (const m of f.text.matchAll(/\b(?:getBalance|getTransactionCount|getCode|getTransactionReceipt)\s*\(\s*(?:null|undefined)\s*[,)]/g)) {
      out.push(mk("rpc", "rpc.null-required-arg", "look-closely", f, m.index!, "A read is called with null or undefined", "Validate the address or hash before the call."));
    }
    for (const m of f.text.matchAll(/\bgetLogs\s*\(\s*\{[^}]*\b(?:address|fromBlock)\s*:\s*(?:undefined|null)/g)) {
      out.push(mk("rpc", "rpc.logs-null-filter", "attention", f, m.index!, "getLogs has a null or undefined filter field", "An empty filter can scan the whole chain. Set address and a bounded block range (Railhaus limits ranges)."));
    }
    return out;
  },
];

// ---------------------------------------------------------------- pay
export const payRules: Rule[] = [
  (f) => {
    if (!isCode(f.path) || isTest(f.path)) return [];
    const t = f.text;
    const out: Finding[] = [];
    const handler = /(webhooks?\/(?:gully-?pay|tendra)|(?:gullypay|tendra)[-_]?webhook|x-gullypay-event\b)/i.exec(t);
    if (!handler) return out;
    const sigHdr = /x-gullypay-(timestamped-)?signature/i.exec(t);
    if (!sigHdr) return [mk("pay", "pay.webhook-no-verify", "look-closely", f, handler.index, "Tendra webhook handler does not check a signature", "Verify X-GullyPay-Timestamped-Signature on the raw body before trusting the event. Without it anyone can forge a paid order.")];
    if (!/(timingSafeEqual|compare_digest|ConstantTimeCompare|hash_equals|hmac\.Equal)/.test(t)) out.push(mk("pay", "pay.compare-unsafe", "look-closely", f, sigHdr.index, "Signature is not compared in constant time", "Use crypto.timingSafeEqual (Node) or hmac.compare_digest (Python) on equal-length buffers."));
    if (!/x-gullypay-timestamped-signature/i.test(t)) out.push(mk("pay", "pay.no-timestamp", "attention", f, sigHdr.index, "No replay protection (timestamped signature unused)", "Use X-GullyPay-Timestamped-Signature: t=<unix>,v1=<hmac of \"t.body\">, and refuse t more than 5 minutes from your clock."));
    if (/JSON\.stringify\s*\(\s*req\.body/.test(t) || /createHmac[\s\S]{0,80}update\s*\(\s*JSON\.stringify/.test(t)) out.push(mk("pay", "pay.parsed-body-hmac", "attention", f, sigHdr.index, "Signature computed over a re-serialised body", "Use the raw body (express.raw) so the bytes match what Tendra signed."));
    if (!/x-gullypay-event-id|event\.id|evt\.id|\.id\b[\s\S]{0,40}(seen|processed|dedupe|idempot)/i.test(t)) out.push(mk("pay", "pay.no-dedupe", "info", f, handler.index, "Events are not deduplicated", "Deliveries retry with the same X-GullyPay-Event-Id. Store it and ignore repeats."));
    if (/checkout\.session\.completed/.test(t) && !/(amount|status\s*===?\s*['"]completed)/.test(t)) out.push(mk("pay", "pay.fulfil-unchecked", "info", f, handler.index, "Order is fulfilled without checking amount or status", "Check status is completed and the amount equals your order before fulfilling."));
    return out;
  },
];

// ---------------------------------------------------------------- id
export const idRules: Rule[] = [
  (f) => {
    const out: Finding[] = [];
    for (const m of f.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'](https?:\/\/(?:oriden|gullyid)\.xyz\/sdk(?:\/v1)?\.js[^"']*)["'][^>]*>/gi)) { // names-gate: both hosts serve the SDK
      if (!/[?&]v=\d|\/v\d+\.\d+\.\d+\.js/.test(m[1]!)) out.push(mk("id", "id.sdk-floating", "attention", f, m.index!, "Oriden SDK loads a floating file", "Pin a version (https://oriden.xyz/sdk/v1.15.0.js) and add integrity: the floating file can be cached for hours and changes under you."));
    }
    for (const m of f.text.matchAll(/redirect_?uri["']?\s*[:=]\s*["'`]([^"'`]+)["'`]/gi)) {
      const u = m[1]!;
      if (/\*/.test(u)) out.push(mk("id", "id.redirect-wildcard", "look-closely", f, m.index!, "Redirect URI contains a wildcard", "Register and send exact redirect URIs only."));
      else if (/^http:\/\//i.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(u)) out.push(mk("id", "id.redirect-http", "look-closely", f, m.index!, "Redirect URI is plain http", "Use https for every redirect URI except localhost."));
    }
    if (/(oriden|gullyid)\.xyz\/sdk/.test(f.text)) { // names-gate: both hosts serve the SDK
      for (const m of f.text.matchAll(/http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*content\s*=\s*["']([^"']*)["']/gi)) {
        const script = /script-src([^;]*)/.exec(m[1]!)?.[1] ?? "";
        if (script && !/(oriden|gullyid)\.xyz/.test(script)) out.push( // names-gate: both hosts serve the SDK
          mk("id", "id.csp", "attention", f, m.index!, "CSP script-src does not allow oriden.xyz", "Add https://oriden.xyz to script-src (and connect-src) so the sign-in SDK loads."));
      }
    }
    return out;
  },
];
export { lineAt };
