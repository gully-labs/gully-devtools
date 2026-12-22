var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// packages/checks/dist/src/types.js
var require_types = __commonJS({
  "packages/checks/dist/src/types.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.MODULE_INFO = exports2.MODULES = void 0;
    exports2.MODULES = ["core", "swoop", "rpc", "pay", "id", "multisig", "web", "secrets"];
    exports2.MODULE_INFO = {
      core: { name: "Gully Core", does: "Checks fee values against the manifest rules (0.30% builder fee, 0.40% cap), hook permission bitmaps, hard-coded addresses and sends without a simulation; validates airdrop CSVs (500 holders).", never: "Never sends a transaction, never reads a key, never says a contract is safe or audited." },
      swoop: { name: "Swoop Ads", does: "Checks the tag script (pinned version + SRI), CSP, spot placement on money pages, link previews and UTM, and pay-per-action postback signature handling.", never: "Never loads the tag, never calls Swoop, never approves a campaign." },
      rpc: { name: "Railhaus", does: "Flags hard-coded RPC keys in URLs and JSON-RPC calls that may send null for required arguments; gives config snippets for viem, ethers, Hardhat and Foundry.", never: "Never calls an RPC and never prints a key value." },
      pay: { name: "Tendra", does: "Checks webhook handlers for missing verification, unsafe compare, replay protection and raw-body use; signs and verifies test webhooks locally.", never: "Never contacts Tendra and never uses a real signing secret (tests use a throwaway one you type)." },
      id: { name: "Oriden", does: "Checks the sign-in SDK is pinned, redirect URIs are exact https, and the CSP allows the SDK.", never: "Never signs anyone in and never reads tokens." },
      multisig: { name: "Morion Safe", does: "Validates Transaction Builder batch JSON for Morion Safe (chain id, addresses, values, calldata).", never: "Never signs, proposes or executes a Safe transaction." },
      web: { name: "Web basics", does: "Flags third-party script tags without integrity (SRI).", never: "Never fetches the script it checks." },
      secrets: { name: "Secrets", does: "Finds private keys, seed phrases, bearer tokens and key-shaped strings, and reports the place only.", never: "Never prints the value it found." }
    };
  }
});

// packages/core/dist/src/chains.js
var require_chains = __commonJS({
  "packages/core/dist/src/chains.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.DEFAULT_CHAIN = exports2.CHAINS = void 0;
    exports2.CHAINS = [
      { chainId: 8453, name: "Base", testnet: false },
      { chainId: 1, name: "Ethereum", testnet: false },
      { chainId: 42161, name: "Arbitrum One", testnet: false },
      { chainId: 56, name: "BNB Chain", testnet: false },
      { chainId: 4663, name: "Robinhood Chain", testnet: false },
      { chainId: 99901, name: "Kinetiq Elysium", testnet: false },
      { chainId: 6714, name: "Anubis Network", testnet: false },
      { chainId: 7878787, name: "Morion Testnet", testnet: true }
    ];
    exports2.DEFAULT_CHAIN = 8453;
  }
});

// packages/core/dist/src/samples.js
var require_samples = __commonJS({
  "packages/core/dist/src/samples.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.SAMPLE = exports2.SAMPLE_CONTRACT = exports2.SAMPLE_TX = exports2.SAMPLE_TOKEN = void 0;
    var chains_1 = require_chains();
    exports2.SAMPLE_TOKEN = "0x00000000000000000000000000000000000a11ce";
    exports2.SAMPLE_TX = "0x" + "ab".repeat(32);
    exports2.SAMPLE_CONTRACT = "0x00000000000000000000000000000000000c0de1";
    var base = { id: 8453, name: "Base" };
    exports2.SAMPLE = {
      explain: (input) => {
        const tx = input.length === 66;
        return {
          kind: tx ? "tx" : "address",
          chain: base,
          headline: tx ? "Sample: moves 10 SAMPLE tokens on Base" : "Sample: a contract on Base",
          level: "none",
          levelText: "No known risks found by these checks.",
          summary: { text: tx ? "Sample answer. 10 SAMPLE moved from one wallet to another." : "Sample answer. A contract with published source.", source: "template" },
          facts: [
            { key: "tx.method", label: tx ? "Method called" : "Source published", display: tx ? "transfer" : "yes", status: "ok" },
            { key: "contract.ageDays", label: "Contract age", display: "not available", status: "unavailable" }
          ],
          findings: [],
          flows: [],
          links: [],
          sources: ["sample"],
          asOf: "2026-01-01T00:00:00.000Z"
        };
      },
      token: (address) => ({
        chain: base,
        address,
        symbol: "SAMPLE",
        name: "Sample Token",
        price: { usdText: "$0.0042" },
        marketCap: { usdText: "$10K MC" },
        ageDays: 31,
        risks: [{ title: "One wallet owns the contract", level: "caution", detail: "Sample line." }],
        notChecked: ["Who holds the supply."],
        levelText: "Some things need a second look."
      }),
      chains: chains_1.CHAINS.map((c) => ({ id: c.chainId, name: c.name, testnet: c.testnet, served: true, head: null }))
    };
  }
});

// packages/core/dist/src/api.js
var require_api = __commonJS({
  "packages/core/dist/src/api.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.createClient = exports2.SampleClient = exports2.LiveClient = exports2.ApiError = exports2.USER_AGENT = exports2.API_BASE = void 0;
    exports2.tokenLines = tokenLines;
    var samples_1 = require_samples();
    exports2.API_BASE = "https://api.askzayden.xyz";
    exports2.USER_AGENT = "gully-devtools/0.2.0";
    var ApiError = class extends Error {
      code;
      hint;
      constructor(code, message, hint) {
        super(message);
        this.code = code;
        this.hint = hint;
      }
    };
    exports2.ApiError = ApiError;
    var LiveClient = class {
      o;
      kind = "live";
      constructor(o = {}) {
        this.o = o;
      }
      async call(path, body) {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), this.o.timeoutMs ?? 45e3);
        try {
          const r = await (this.o.fetchImpl ?? fetch)((this.o.base ?? exports2.API_BASE) + path, {
            method: body === void 0 ? "GET" : "POST",
            headers: { accept: "application/json", "user-agent": exports2.USER_AGENT, ...body === void 0 ? {} : { "content-type": "application/json" } },
            ...body === void 0 ? {} : { body: JSON.stringify(body) },
            signal: ctl.signal,
            redirect: "error"
          });
          const j = await r.json().catch(() => null);
          if (!r.ok)
            throw new ApiError(String(j?.error?.code ?? "upstream_error"), String(j?.error?.message ?? `Zayden answered with an error (${r.status}).`).slice(0, 400));
          if (!j || typeof j !== "object")
            throw new ApiError("upstream_error", "Zayden sent an unreadable answer.");
          return j;
        } catch (e) {
          if (e instanceof ApiError)
            throw e;
          throw new ApiError("network", e.name === "AbortError" ? "Zayden did not answer in time." : "Could not reach Zayden.", "Check your network and try again.");
        } finally {
          clearTimeout(timer);
        }
      }
      explain(body) {
        return this.call("/v1/explain", body);
      }
      token(chainId, address) {
        return this.call(`/v1/token/${chainId}/${address}`);
      }
      async chains() {
        const j = await this.call("/v1/explain/chains");
        if (!Array.isArray(j.chains))
          throw new ApiError("upstream_error", "Zayden sent an unreadable chain list.");
        return j.chains;
      }
      status() {
        return this.call("/v1/status");
      }
    };
    exports2.LiveClient = LiveClient;
    var SampleClient = class {
      kind = "sample";
      async explain(body) {
        return samples_1.SAMPLE.explain("input" in body ? body.input : body.data);
      }
      async token(_chainId, address) {
        return samples_1.SAMPLE.token(address);
      }
      async chains() {
        return samples_1.SAMPLE.chains;
      }
      async status() {
        return { state: "sample" };
      }
    };
    exports2.SampleClient = SampleClient;
    var createClient = (o = {}) => o.offline ? new SampleClient() : new LiveClient(o);
    exports2.createClient = createClient;
    function tokenLines(t) {
      const price = t.price?.unpriced || !t.price?.usdText ? "unpriced" : t.price.usdText;
      const out = [`${t.name ?? "Unnamed token"} (${t.symbol ?? "?"}) on ${t.chain.name}`, `Price: ${price}${t.marketCap?.usdText ? `, ${t.marketCap.usdText}` : ""}`];
      if (typeof t.ageDays === "number")
        out.push(`Age: ${t.ageDays} days`);
      if (t.powers?.owner?.note)
        out.push(`Owner: ${t.powers.owner.note}`);
      if (t.sellTest?.text)
        out.push(`Sell test: ${t.sellTest.text}`);
      for (const r of t.risks ?? [])
        out.push(`${r.level === "high" ? "Warning" : "Check"}: ${r.title}. ${r.detail}`);
      if (t.notChecked?.length)
        out.push(`Not checked: ${t.notChecked.join(" ")}`);
      return out;
    }
  }
});

// packages/core/dist/src/detect.js
var require_detect = __commonJS({
  "packages/core/dist/src/detect.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.ADDRESS_RE = void 0;
    exports2.detect = detect;
    exports2.findAddresses = findAddresses;
    exports2.ADDRESS_RE = /0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g;
    var TX_RE = /^0x[0-9a-fA-F]{64}$/;
    var ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
    function detect(input) {
      const t = input.trim();
      if (TX_RE.test(t))
        return { kind: "tx", value: t };
      if (ADDR_RE.test(t))
        return { kind: "address", value: t };
      if (/^0x([0-9a-fA-F]{2}){4,}$/.test(t))
        return { kind: "calldata", value: t };
      if (t.startsWith("[") || t.startsWith("{")) {
        try {
          const j = JSON.parse(t);
          const arr = Array.isArray(j) ? j : Array.isArray(j?.abi) ? j.abi : null;
          if (arr && arr.length > 0 && arr.every((x) => x && typeof x === "object" && typeof x.type === "string"))
            return { kind: "abi", value: arr };
        } catch {
        }
      }
      if (/\b(pragma\s+solidity|contract\s+\w+|interface\s+\w+|library\s+\w+)\b/.test(t) && t.includes("{"))
        return { kind: "solidity", value: t };
      return { kind: "text", value: t };
    }
    function findAddresses(text, max = 50) {
      const out = /* @__PURE__ */ new Set();
      for (const m of text.matchAll(exports2.ADDRESS_RE)) {
        out.add(m[0]);
        if (out.size >= max)
          break;
      }
      return [...out];
    }
  }
});

// packages/core/dist/src/safety.js
var require_safety = __commonJS({
  "packages/core/dist/src/safety.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.GENERATED_CODE_LINE = exports2.INFO_ONLY_LINE = void 0;
    exports2.softenClaims = softenClaims;
    exports2.untrustedBlock = untrustedBlock;
    exports2.redactSecrets = redactSecrets;
    exports2.INFO_ONLY_LINE = "Information only, not financial advice or an audit. Check the source and test before you rely on it.";
    exports2.GENERATED_CODE_LINE = "Generated code is a draft: it is not audited. Review it and run tests before mainnet.";
    var BANNED = [
      [/\b(is|are|looks|seems)\s+(completely\s+|totally\s+|100%\s+)?(safe|secure|audited|vetted|legit|legitimate)\b/gi, "passed the checks you ran"],
      [/\bno\s+scam\b/gi, "no issue found by this check"],
      [/\bverified\s+token\b/gi, "token with verified source"],
      [/\bguaranteed?\b/gi, "expected"]
    ];
    function softenClaims(text) {
      let changed = 0;
      let out = text;
      for (const [re, rep] of BANNED) {
        out = out.replace(re, () => {
          changed++;
          return rep;
        });
      }
      return { text: out, changed };
    }
    function untrustedBlock(label, body, max = 12e3) {
      const nonce = Math.random().toString(36).slice(2, 10);
      const clipped = body.length > max ? body.slice(0, max) + "\n[cut]" : body;
      const clean = clipped.replace(/<\/?untrusted[^>]*>/gi, "");
      return `<untrusted-${nonce} label="${label.replace(/[^\w .:-]/g, "")}">
${clean}
</untrusted-${nonce}>`;
    }
    function redactSecrets(text) {
      const removed = {};
      const rules = [
        ["private key", /\b0x[0-9a-fA-F]{64}\b(?=[\s"'`;,)]*$|["'`])/gm, "[removed: 32-byte hex]"],
        ["secret assignment", /^(\s*(?:export\s+)?[A-Z0-9_]*(?:PRIVATE_KEY|SECRET|MNEMONIC|SEED|API_KEY|TOKEN|PASSWORD)[A-Z0-9_]*\s*[=:]\s*).+$/gim, "$1[removed]"],
        ["seed phrase", /\b(?:[a-z]{3,8}\s+){11}(?:[a-z]{3,8}\s+){0,12}[a-z]{3,8}\b(?=\s*["'`]?\s*$)/gm, "[removed: possible seed phrase]"],
        ["bearer token", /\bBearer\s+[A-Za-z0-9._~+\/-]{20,}/g, "Bearer [removed]"],
        ["api key", /\b(?:sk|pk|gk|gly)[-_][A-Za-z0-9]{16,}\b/g, "[removed: key]"]
      ];
      let out = text;
      for (const [name, re, rep] of rules) {
        out = out.replace(re, (...a) => {
          removed[name] = (removed[name] ?? 0) + 1;
          return typeof rep === "string" ? rep.replace("$1", String(a[1] ?? "")) : "";
        });
      }
      return { text: out, removed };
    }
  }
});

// packages/core/dist/src/ask.js
var require_ask = __commonJS({
  "packages/core/dist/src/ask.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.MAX_QUESTION = exports2.ASK_ENDPOINT = exports2.AskError = void 0;
    exports2.buildQuestion = buildQuestion;
    exports2.contextRoom = contextRoom;
    exports2.ask = ask;
    var api_1 = require_api();
    var safety_1 = require_safety();
    var AskError = class extends Error {
      code;
      hint;
      constructor(code, message, hint) {
        super(message);
        this.code = code;
        this.hint = hint;
      }
    };
    exports2.AskError = AskError;
    exports2.ASK_ENDPOINT = api_1.API_BASE + "/v1/ask";
    exports2.MAX_QUESTION = 2e3;
    function buildQuestion(input) {
      const parts = [];
      for (const c of input.context ?? [])
        parts.push((0, safety_1.untrustedBlock)(c.label, c.body));
      parts.push(input.question.trim());
      return parts.join("\n\n");
    }
    function contextRoom(input) {
      const empty = { ...input, context: (input.context ?? []).map((c) => ({ label: c.label, body: "" })) };
      return Math.max(0, exports2.MAX_QUESTION - buildQuestion(empty).length - 20);
    }
    async function ask(input, opts = {}) {
      if (input.question.trim().length < 2)
        throw new AskError("bad_input", "Type a question first.");
      const question = buildQuestion(input);
      if (question.length > exports2.MAX_QUESTION)
        throw new AskError("bad_input", `That is ${question.length.toLocaleString("en-US")} characters. Zayden takes up to ${exports2.MAX_QUESTION.toLocaleString("en-US")}.`, "Ask about a smaller part.");
      const f = opts.fetchImpl ?? fetch;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 6e4);
      let res;
      let j;
      try {
        res = await f(opts.endpoint ?? exports2.ASK_ENDPOINT, {
          method: "POST",
          redirect: "error",
          signal: ctl.signal,
          headers: { "content-type": "application/json", accept: "application/json", "user-agent": api_1.USER_AGENT, ...opts.token ? { authorization: `Bearer ${opts.token}` } : {} },
          body: JSON.stringify({ question, history: (input.history ?? []).slice(-4), ...input.docsOnly ? { docsOnly: true } : { general: true } })
        });
        j = await res.json().catch(() => null);
      } catch (e) {
        throw new AskError("network", e.name === "AbortError" ? "Zayden did not answer in time." : "Could not reach Zayden.", "Check your network and try again.");
      } finally {
        clearTimeout(timer);
      }
      if (res.status === 429)
        throw new AskError("rate_limited", "Too many questions in a minute.", "Wait a minute and try again.");
      if (res.status === 401)
        throw new AskError("signed_out", "Zayden did not accept the sign-in.");
      if (res.status === 400)
        throw new AskError("bad_input", String(j?.error?.message ?? "Zayden refused the question.").slice(0, 300));
      if (!res.ok)
        throw new AskError("upstream", `Zayden answered with an error (${res.status}).`);
      if (typeof j?.answer !== "string")
        throw new AskError("upstream", "Zayden sent an unreadable answer.");
      const mode = ["answer", "general", "retrieval_only", "not_in_docs"].includes(j.mode) ? j.mode : "answer";
      const written = mode === "answer" || mode === "general";
      const soft = (0, safety_1.softenClaims)(written ? j.answer : String(j.body ?? j.answer));
      let note;
      if (mode === "general")
        note = String(j.label ?? "General answer, not from the docs. It can be wrong: check anything that matters.");
      else if (input.docsOnly)
        note = void 0;
      else if (j.state === "signin_required")
        note = "Your free written answers are used up, so these are only the matching doc sections. Ask on https://askzayden.xyz signed in for more.";
      else if (mode === "retrieval_only")
        note = String(j.notice ?? "No written answer right now. These are the matching doc sections.");
      return {
        answer: soft.text,
        mode,
        written,
        note,
        citations: Array.isArray(j.citations) ? j.citations.slice(0, 12).map((c, i) => ({ n: Number(c?.n ?? i + 1), title: [c?.title, c?.section].filter(Boolean).join(": ").slice(0, 160), url: String(c?.url ?? "") })).filter((c) => /^https:\/\//.test(c.url)) : [],
        softened: soft.changed,
        footer: safety_1.INFO_ONLY_LINE
      };
    }
  }
});

// node_modules/@noble/hashes/_u64.js
var require_u64 = __commonJS({
  "node_modules/@noble/hashes/_u64.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.toBig = exports2.shrSL = exports2.shrSH = exports2.rotrSL = exports2.rotrSH = exports2.rotrBL = exports2.rotrBH = exports2.rotr32L = exports2.rotr32H = exports2.rotlSL = exports2.rotlSH = exports2.rotlBL = exports2.rotlBH = exports2.add5L = exports2.add5H = exports2.add4L = exports2.add4H = exports2.add3L = exports2.add3H = void 0;
    exports2.add = add;
    exports2.fromBig = fromBig;
    exports2.split = split;
    var U32_MASK64 = /* @__PURE__ */ BigInt(2 ** 32 - 1);
    var _32n = /* @__PURE__ */ BigInt(32);
    function fromBig(n, le = false) {
      if (le)
        return { h: Number(n & U32_MASK64), l: Number(n >> _32n & U32_MASK64) };
      return { h: Number(n >> _32n & U32_MASK64) | 0, l: Number(n & U32_MASK64) | 0 };
    }
    function split(lst, le = false) {
      const len = lst.length;
      let Ah = new Uint32Array(len);
      let Al = new Uint32Array(len);
      for (let i = 0; i < len; i++) {
        const { h, l } = fromBig(lst[i], le);
        [Ah[i], Al[i]] = [h, l];
      }
      return [Ah, Al];
    }
    var toBig = (h, l) => BigInt(h >>> 0) << _32n | BigInt(l >>> 0);
    exports2.toBig = toBig;
    var shrSH = (h, _l, s) => h >>> s;
    exports2.shrSH = shrSH;
    var shrSL = (h, l, s) => h << 32 - s | l >>> s;
    exports2.shrSL = shrSL;
    var rotrSH = (h, l, s) => h >>> s | l << 32 - s;
    exports2.rotrSH = rotrSH;
    var rotrSL = (h, l, s) => h << 32 - s | l >>> s;
    exports2.rotrSL = rotrSL;
    var rotrBH = (h, l, s) => h << 64 - s | l >>> s - 32;
    exports2.rotrBH = rotrBH;
    var rotrBL = (h, l, s) => h >>> s - 32 | l << 64 - s;
    exports2.rotrBL = rotrBL;
    var rotr32H = (_h, l) => l;
    exports2.rotr32H = rotr32H;
    var rotr32L = (h, _l) => h;
    exports2.rotr32L = rotr32L;
    var rotlSH = (h, l, s) => h << s | l >>> 32 - s;
    exports2.rotlSH = rotlSH;
    var rotlSL = (h, l, s) => l << s | h >>> 32 - s;
    exports2.rotlSL = rotlSL;
    var rotlBH = (h, l, s) => l << s - 32 | h >>> 64 - s;
    exports2.rotlBH = rotlBH;
    var rotlBL = (h, l, s) => h << s - 32 | l >>> 64 - s;
    exports2.rotlBL = rotlBL;
    function add(Ah, Al, Bh, Bl) {
      const l = (Al >>> 0) + (Bl >>> 0);
      return { h: Ah + Bh + (l / 2 ** 32 | 0) | 0, l: l | 0 };
    }
    var add3L = (Al, Bl, Cl) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0);
    exports2.add3L = add3L;
    var add3H = (low, Ah, Bh, Ch) => Ah + Bh + Ch + (low / 2 ** 32 | 0) | 0;
    exports2.add3H = add3H;
    var add4L = (Al, Bl, Cl, Dl) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0) + (Dl >>> 0);
    exports2.add4L = add4L;
    var add4H = (low, Ah, Bh, Ch, Dh) => Ah + Bh + Ch + Dh + (low / 2 ** 32 | 0) | 0;
    exports2.add4H = add4H;
    var add5L = (Al, Bl, Cl, Dl, El) => (Al >>> 0) + (Bl >>> 0) + (Cl >>> 0) + (Dl >>> 0) + (El >>> 0);
    exports2.add5L = add5L;
    var add5H = (low, Ah, Bh, Ch, Dh, Eh) => Ah + Bh + Ch + Dh + Eh + (low / 2 ** 32 | 0) | 0;
    exports2.add5H = add5H;
    var u64 = {
      fromBig,
      split,
      toBig,
      shrSH,
      shrSL,
      rotrSH,
      rotrSL,
      rotrBH,
      rotrBL,
      rotr32H,
      rotr32L,
      rotlSH,
      rotlSL,
      rotlBH,
      rotlBL,
      add,
      add3L,
      add3H,
      add4L,
      add4H,
      add5H,
      add5L
    };
    exports2.default = u64;
  }
});

// node_modules/@noble/hashes/cryptoNode.js
var require_cryptoNode = __commonJS({
  "node_modules/@noble/hashes/cryptoNode.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.crypto = void 0;
    var nc = require("node:crypto");
    exports2.crypto = nc && typeof nc === "object" && "webcrypto" in nc ? nc.webcrypto : nc && typeof nc === "object" && "randomBytes" in nc ? nc : void 0;
  }
});

// node_modules/@noble/hashes/utils.js
var require_utils = __commonJS({
  "node_modules/@noble/hashes/utils.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.wrapXOFConstructorWithOpts = exports2.wrapConstructorWithOpts = exports2.wrapConstructor = exports2.Hash = exports2.nextTick = exports2.swap32IfBE = exports2.byteSwapIfBE = exports2.swap8IfBE = exports2.isLE = void 0;
    exports2.isBytes = isBytes;
    exports2.anumber = anumber;
    exports2.abytes = abytes;
    exports2.ahash = ahash;
    exports2.aexists = aexists;
    exports2.aoutput = aoutput;
    exports2.u8 = u8;
    exports2.u32 = u32;
    exports2.clean = clean;
    exports2.createView = createView;
    exports2.rotr = rotr;
    exports2.rotl = rotl;
    exports2.byteSwap = byteSwap;
    exports2.byteSwap32 = byteSwap32;
    exports2.bytesToHex = bytesToHex;
    exports2.hexToBytes = hexToBytes;
    exports2.asyncLoop = asyncLoop;
    exports2.utf8ToBytes = utf8ToBytes;
    exports2.bytesToUtf8 = bytesToUtf8;
    exports2.toBytes = toBytes;
    exports2.kdfInputToBytes = kdfInputToBytes;
    exports2.concatBytes = concatBytes;
    exports2.checkOpts = checkOpts;
    exports2.createHasher = createHasher;
    exports2.createOptHasher = createOptHasher;
    exports2.createXOFer = createXOFer;
    exports2.randomBytes = randomBytes;
    var crypto_1 = require_cryptoNode();
    function isBytes(a) {
      return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
    }
    function anumber(n) {
      if (!Number.isSafeInteger(n) || n < 0)
        throw new Error("positive integer expected, got " + n);
    }
    function abytes(b, ...lengths) {
      if (!isBytes(b))
        throw new Error("Uint8Array expected");
      if (lengths.length > 0 && !lengths.includes(b.length))
        throw new Error("Uint8Array expected of length " + lengths + ", got length=" + b.length);
    }
    function ahash(h) {
      if (typeof h !== "function" || typeof h.create !== "function")
        throw new Error("Hash should be wrapped by utils.createHasher");
      anumber(h.outputLen);
      anumber(h.blockLen);
    }
    function aexists(instance, checkFinished = true) {
      if (instance.destroyed)
        throw new Error("Hash instance has been destroyed");
      if (checkFinished && instance.finished)
        throw new Error("Hash#digest() has already been called");
    }
    function aoutput(out, instance) {
      abytes(out);
      const min = instance.outputLen;
      if (out.length < min) {
        throw new Error("digestInto() expects output buffer of length at least " + min);
      }
    }
    function u8(arr) {
      return new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    }
    function u32(arr) {
      return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
    }
    function clean(...arrays) {
      for (let i = 0; i < arrays.length; i++) {
        arrays[i].fill(0);
      }
    }
    function createView(arr) {
      return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
    }
    function rotr(word, shift) {
      return word << 32 - shift | word >>> shift;
    }
    function rotl(word, shift) {
      return word << shift | word >>> 32 - shift >>> 0;
    }
    exports2.isLE = (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
    function byteSwap(word) {
      return word << 24 & 4278190080 | word << 8 & 16711680 | word >>> 8 & 65280 | word >>> 24 & 255;
    }
    exports2.swap8IfBE = exports2.isLE ? (n) => n : (n) => byteSwap(n);
    exports2.byteSwapIfBE = exports2.swap8IfBE;
    function byteSwap32(arr) {
      for (let i = 0; i < arr.length; i++) {
        arr[i] = byteSwap(arr[i]);
      }
      return arr;
    }
    exports2.swap32IfBE = exports2.isLE ? (u) => u : byteSwap32;
    var hasHexBuiltin = /* @__PURE__ */ (() => (
      // @ts-ignore
      typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
    ))();
    var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
    function bytesToHex(bytes) {
      abytes(bytes);
      if (hasHexBuiltin)
        return bytes.toHex();
      let hex = "";
      for (let i = 0; i < bytes.length; i++) {
        hex += hexes[bytes[i]];
      }
      return hex;
    }
    var asciis = { _0: 48, _9: 57, A: 65, F: 70, a: 97, f: 102 };
    function asciiToBase16(ch) {
      if (ch >= asciis._0 && ch <= asciis._9)
        return ch - asciis._0;
      if (ch >= asciis.A && ch <= asciis.F)
        return ch - (asciis.A - 10);
      if (ch >= asciis.a && ch <= asciis.f)
        return ch - (asciis.a - 10);
      return;
    }
    function hexToBytes(hex) {
      if (typeof hex !== "string")
        throw new Error("hex string expected, got " + typeof hex);
      if (hasHexBuiltin)
        return Uint8Array.fromHex(hex);
      const hl = hex.length;
      const al = hl / 2;
      if (hl % 2)
        throw new Error("hex string expected, got unpadded hex of length " + hl);
      const array = new Uint8Array(al);
      for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
        const n1 = asciiToBase16(hex.charCodeAt(hi));
        const n2 = asciiToBase16(hex.charCodeAt(hi + 1));
        if (n1 === void 0 || n2 === void 0) {
          const char = hex[hi] + hex[hi + 1];
          throw new Error('hex string expected, got non-hex character "' + char + '" at index ' + hi);
        }
        array[ai] = n1 * 16 + n2;
      }
      return array;
    }
    var nextTick = async () => {
    };
    exports2.nextTick = nextTick;
    async function asyncLoop(iters, tick, cb) {
      let ts = Date.now();
      for (let i = 0; i < iters; i++) {
        cb(i);
        const diff = Date.now() - ts;
        if (diff >= 0 && diff < tick)
          continue;
        await (0, exports2.nextTick)();
        ts += diff;
      }
    }
    function utf8ToBytes(str) {
      if (typeof str !== "string")
        throw new Error("string expected");
      return new Uint8Array(new TextEncoder().encode(str));
    }
    function bytesToUtf8(bytes) {
      return new TextDecoder().decode(bytes);
    }
    function toBytes(data) {
      if (typeof data === "string")
        data = utf8ToBytes(data);
      abytes(data);
      return data;
    }
    function kdfInputToBytes(data) {
      if (typeof data === "string")
        data = utf8ToBytes(data);
      abytes(data);
      return data;
    }
    function concatBytes(...arrays) {
      let sum2 = 0;
      for (let i = 0; i < arrays.length; i++) {
        const a = arrays[i];
        abytes(a);
        sum2 += a.length;
      }
      const res = new Uint8Array(sum2);
      for (let i = 0, pad = 0; i < arrays.length; i++) {
        const a = arrays[i];
        res.set(a, pad);
        pad += a.length;
      }
      return res;
    }
    function checkOpts(defaults, opts) {
      if (opts !== void 0 && {}.toString.call(opts) !== "[object Object]")
        throw new Error("options should be object or undefined");
      const merged = Object.assign(defaults, opts);
      return merged;
    }
    var Hash = class {
    };
    exports2.Hash = Hash;
    function createHasher(hashCons) {
      const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
      const tmp = hashCons();
      hashC.outputLen = tmp.outputLen;
      hashC.blockLen = tmp.blockLen;
      hashC.create = () => hashCons();
      return hashC;
    }
    function createOptHasher(hashCons) {
      const hashC = (msg, opts) => hashCons(opts).update(toBytes(msg)).digest();
      const tmp = hashCons({});
      hashC.outputLen = tmp.outputLen;
      hashC.blockLen = tmp.blockLen;
      hashC.create = (opts) => hashCons(opts);
      return hashC;
    }
    function createXOFer(hashCons) {
      const hashC = (msg, opts) => hashCons(opts).update(toBytes(msg)).digest();
      const tmp = hashCons({});
      hashC.outputLen = tmp.outputLen;
      hashC.blockLen = tmp.blockLen;
      hashC.create = (opts) => hashCons(opts);
      return hashC;
    }
    exports2.wrapConstructor = createHasher;
    exports2.wrapConstructorWithOpts = createOptHasher;
    exports2.wrapXOFConstructorWithOpts = createXOFer;
    function randomBytes(bytesLength = 32) {
      if (crypto_1.crypto && typeof crypto_1.crypto.getRandomValues === "function") {
        return crypto_1.crypto.getRandomValues(new Uint8Array(bytesLength));
      }
      if (crypto_1.crypto && typeof crypto_1.crypto.randomBytes === "function") {
        return Uint8Array.from(crypto_1.crypto.randomBytes(bytesLength));
      }
      throw new Error("crypto.getRandomValues must be defined");
    }
  }
});

// node_modules/@noble/hashes/sha3.js
var require_sha3 = __commonJS({
  "node_modules/@noble/hashes/sha3.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.shake256 = exports2.shake128 = exports2.keccak_512 = exports2.keccak_384 = exports2.keccak_256 = exports2.keccak_224 = exports2.sha3_512 = exports2.sha3_384 = exports2.sha3_256 = exports2.sha3_224 = exports2.Keccak = void 0;
    exports2.keccakP = keccakP;
    var _u64_ts_1 = require_u64();
    var utils_ts_1 = require_utils();
    var _0n = BigInt(0);
    var _1n = BigInt(1);
    var _2n = BigInt(2);
    var _7n = BigInt(7);
    var _256n = BigInt(256);
    var _0x71n = BigInt(113);
    var SHA3_PI = [];
    var SHA3_ROTL = [];
    var _SHA3_IOTA = [];
    for (let round = 0, R = _1n, x = 1, y = 0; round < 24; round++) {
      [x, y] = [y, (2 * x + 3 * y) % 5];
      SHA3_PI.push(2 * (5 * y + x));
      SHA3_ROTL.push((round + 1) * (round + 2) / 2 % 64);
      let t = _0n;
      for (let j = 0; j < 7; j++) {
        R = (R << _1n ^ (R >> _7n) * _0x71n) % _256n;
        if (R & _2n)
          t ^= _1n << (_1n << /* @__PURE__ */ BigInt(j)) - _1n;
      }
      _SHA3_IOTA.push(t);
    }
    var IOTAS = (0, _u64_ts_1.split)(_SHA3_IOTA, true);
    var SHA3_IOTA_H = IOTAS[0];
    var SHA3_IOTA_L = IOTAS[1];
    var rotlH = (h, l, s) => s > 32 ? (0, _u64_ts_1.rotlBH)(h, l, s) : (0, _u64_ts_1.rotlSH)(h, l, s);
    var rotlL = (h, l, s) => s > 32 ? (0, _u64_ts_1.rotlBL)(h, l, s) : (0, _u64_ts_1.rotlSL)(h, l, s);
    function keccakP(s, rounds = 24) {
      const B = new Uint32Array(5 * 2);
      for (let round = 24 - rounds; round < 24; round++) {
        for (let x = 0; x < 10; x++)
          B[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
        for (let x = 0; x < 10; x += 2) {
          const idx1 = (x + 8) % 10;
          const idx0 = (x + 2) % 10;
          const B0 = B[idx0];
          const B1 = B[idx0 + 1];
          const Th = rotlH(B0, B1, 1) ^ B[idx1];
          const Tl = rotlL(B0, B1, 1) ^ B[idx1 + 1];
          for (let y = 0; y < 50; y += 10) {
            s[x + y] ^= Th;
            s[x + y + 1] ^= Tl;
          }
        }
        let curH = s[2];
        let curL = s[3];
        for (let t = 0; t < 24; t++) {
          const shift = SHA3_ROTL[t];
          const Th = rotlH(curH, curL, shift);
          const Tl = rotlL(curH, curL, shift);
          const PI = SHA3_PI[t];
          curH = s[PI];
          curL = s[PI + 1];
          s[PI] = Th;
          s[PI + 1] = Tl;
        }
        for (let y = 0; y < 50; y += 10) {
          for (let x = 0; x < 10; x++)
            B[x] = s[y + x];
          for (let x = 0; x < 10; x++)
            s[y + x] ^= ~B[(x + 2) % 10] & B[(x + 4) % 10];
        }
        s[0] ^= SHA3_IOTA_H[round];
        s[1] ^= SHA3_IOTA_L[round];
      }
      (0, utils_ts_1.clean)(B);
    }
    var Keccak = class _Keccak extends utils_ts_1.Hash {
      // NOTE: we accept arguments in bytes instead of bits here.
      constructor(blockLen, suffix, outputLen, enableXOF = false, rounds = 24) {
        super();
        this.pos = 0;
        this.posOut = 0;
        this.finished = false;
        this.destroyed = false;
        this.enableXOF = false;
        this.blockLen = blockLen;
        this.suffix = suffix;
        this.outputLen = outputLen;
        this.enableXOF = enableXOF;
        this.rounds = rounds;
        (0, utils_ts_1.anumber)(outputLen);
        if (!(0 < blockLen && blockLen < 200))
          throw new Error("only keccak-f1600 function is supported");
        this.state = new Uint8Array(200);
        this.state32 = (0, utils_ts_1.u32)(this.state);
      }
      clone() {
        return this._cloneInto();
      }
      keccak() {
        (0, utils_ts_1.swap32IfBE)(this.state32);
        keccakP(this.state32, this.rounds);
        (0, utils_ts_1.swap32IfBE)(this.state32);
        this.posOut = 0;
        this.pos = 0;
      }
      update(data) {
        (0, utils_ts_1.aexists)(this);
        data = (0, utils_ts_1.toBytes)(data);
        (0, utils_ts_1.abytes)(data);
        const { blockLen, state } = this;
        const len = data.length;
        for (let pos = 0; pos < len; ) {
          const take = Math.min(blockLen - this.pos, len - pos);
          for (let i = 0; i < take; i++)
            state[this.pos++] ^= data[pos++];
          if (this.pos === blockLen)
            this.keccak();
        }
        return this;
      }
      finish() {
        if (this.finished)
          return;
        this.finished = true;
        const { state, suffix, pos, blockLen } = this;
        state[pos] ^= suffix;
        if ((suffix & 128) !== 0 && pos === blockLen - 1)
          this.keccak();
        state[blockLen - 1] ^= 128;
        this.keccak();
      }
      writeInto(out) {
        (0, utils_ts_1.aexists)(this, false);
        (0, utils_ts_1.abytes)(out);
        this.finish();
        const bufferOut = this.state;
        const { blockLen } = this;
        for (let pos = 0, len = out.length; pos < len; ) {
          if (this.posOut >= blockLen)
            this.keccak();
          const take = Math.min(blockLen - this.posOut, len - pos);
          out.set(bufferOut.subarray(this.posOut, this.posOut + take), pos);
          this.posOut += take;
          pos += take;
        }
        return out;
      }
      xofInto(out) {
        if (!this.enableXOF)
          throw new Error("XOF is not possible for this instance");
        return this.writeInto(out);
      }
      xof(bytes) {
        (0, utils_ts_1.anumber)(bytes);
        return this.xofInto(new Uint8Array(bytes));
      }
      digestInto(out) {
        (0, utils_ts_1.aoutput)(out, this);
        if (this.finished)
          throw new Error("digest() was already called");
        this.writeInto(out);
        this.destroy();
        return out;
      }
      digest() {
        return this.digestInto(new Uint8Array(this.outputLen));
      }
      destroy() {
        this.destroyed = true;
        (0, utils_ts_1.clean)(this.state);
      }
      _cloneInto(to) {
        const { blockLen, suffix, outputLen, rounds, enableXOF } = this;
        to || (to = new _Keccak(blockLen, suffix, outputLen, enableXOF, rounds));
        to.state32.set(this.state32);
        to.pos = this.pos;
        to.posOut = this.posOut;
        to.finished = this.finished;
        to.rounds = rounds;
        to.suffix = suffix;
        to.outputLen = outputLen;
        to.enableXOF = enableXOF;
        to.destroyed = this.destroyed;
        return to;
      }
    };
    exports2.Keccak = Keccak;
    var gen = (suffix, blockLen, outputLen) => (0, utils_ts_1.createHasher)(() => new Keccak(blockLen, suffix, outputLen));
    exports2.sha3_224 = (() => gen(6, 144, 224 / 8))();
    exports2.sha3_256 = (() => gen(6, 136, 256 / 8))();
    exports2.sha3_384 = (() => gen(6, 104, 384 / 8))();
    exports2.sha3_512 = (() => gen(6, 72, 512 / 8))();
    exports2.keccak_224 = (() => gen(1, 144, 224 / 8))();
    exports2.keccak_256 = (() => gen(1, 136, 256 / 8))();
    exports2.keccak_384 = (() => gen(1, 104, 384 / 8))();
    exports2.keccak_512 = (() => gen(1, 72, 512 / 8))();
    var genShake = (suffix, blockLen, outputLen) => (0, utils_ts_1.createXOFer)((opts = {}) => new Keccak(blockLen, suffix, opts.dkLen === void 0 ? outputLen : opts.dkLen, true));
    exports2.shake128 = (() => genShake(31, 168, 128 / 8))();
    exports2.shake256 = (() => genShake(31, 136, 256 / 8))();
  }
});

// packages/core/dist/src/solidity.js
var require_solidity = __commonJS({
  "packages/core/dist/src/solidity.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.stripComments = stripComments;
    exports2.selectorOf = selectorOf;
    exports2.canonParams = canonParams;
    exports2.parseSolidity = parseSolidity;
    var sha3_1 = require_sha3();
    var utils_1 = require_utils();
    function stripComments(src) {
      let out = "";
      let i = 0;
      while (i < src.length) {
        const c = src[i];
        const n = src[i + 1];
        if (c === '"' || c === "'") {
          const q = c;
          out += c;
          i++;
          while (i < src.length && src[i] !== q) {
            if (src[i] === "\\") {
              out += src[i];
              i++;
            }
            out += src[i] ?? "";
            i++;
          }
          out += q;
          i++;
        } else if (c === "/" && n === "/") {
          while (i < src.length && src[i] !== "\n")
            i++;
        } else if (c === "/" && n === "*") {
          i += 2;
          while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) {
            if (src[i] === "\n")
              out += "\n";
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
    function matchBrace(s, open) {
      let d = 0;
      for (let i = open; i < s.length; i++) {
        const c = s[i];
        if (c === "{")
          d++;
        else if (c === "}") {
          d--;
          if (d === 0)
            return i;
        }
      }
      return -1;
    }
    function selectorOf(signature) {
      return "0x" + (0, utils_1.bytesToHex)((0, sha3_1.keccak_256)(new TextEncoder().encode(signature))).slice(0, 8);
    }
    function canonParams(params) {
      if (!params.trim())
        return "";
      return params.split(",").map((p) => {
        const words = p.trim().replace(/\b(memory|calldata|storage|indexed)\b/g, " ").trim().split(/\s+/);
        let type = words[0] ?? "";
        if (words.length > 1 && /^(payable)$/.test(words[1]))
          type += "";
        if (type === "uint")
          type = "uint256";
        if (type === "int")
          type = "int256";
        return type;
      }).join(",");
    }
    function parseFunction(stmt) {
      const head = stmt.slice(0, stmt.indexOf("{") === -1 ? stmt.length : stmt.indexOf("{"));
      const m = /^\s*(function\s+(\w+)|constructor|receive|fallback)\s*\(([^)]*)\)([^]*)$/.exec(head.replace(/;\s*$/, ""));
      if (!m)
        return null;
      const kind = m[1].startsWith("function") ? "function" : m[1].trim();
      const name = m[2] ?? kind;
      const params = canonParams(m[3] ?? "");
      const rest = (m[4] ?? "").replace(/returns\s*\([^)]*\)/, " ");
      const vis = /\b(public|external|internal|private)\b/.exec(rest)?.[1] ?? (kind === "receive" || kind === "fallback" ? "external" : "unknown");
      const mut = /\b(view|pure|payable)\b/.exec(rest)?.[1] ?? "nonpayable";
      const reserved = /* @__PURE__ */ new Set(["public", "external", "internal", "private", "view", "pure", "payable", "virtual", "override", "returns", "constant"]);
      const modifiers = [];
      for (const t of rest.replace(/override\s*\([^)]*\)/g, " ").matchAll(/\b([A-Za-z_]\w*)\s*(\([^)]*\))?/g)) {
        if (!reserved.has(t[1]))
          modifiers.push(t[1]);
      }
      const body = stmt.includes("{") ? stmt.slice(stmt.indexOf("{")) : "";
      const exposed = kind === "function" && (vis === "public" || vis === "external");
      return { name, kind, params, visibility: vis, mutability: mut, modifiers, selector: exposed ? selectorOf(`${name}(${params})`) : null, body };
    }
    function parseVar(stmt) {
      const s = stmt.replace(/;\s*$/, "").trim();
      if (/^(using|event|error|struct|enum|import|pragma|function|modifier|constructor|receive|fallback)\b/.test(s))
        return null;
      const eq = s.indexOf("=");
      const left = (eq === -1 ? s : s.slice(0, eq)).trim();
      const init = eq === -1 ? null : s.slice(eq + 1).trim();
      const toks = left.split(/\s+/);
      if (toks.length < 2)
        return null;
      const name = toks[toks.length - 1];
      if (!/^[A-Za-z_]\w*$/.test(name))
        return null;
      const mid = toks.slice(0, -1);
      const kw = /* @__PURE__ */ new Set(["public", "private", "internal", "constant", "immutable", "transient", "override"]);
      const type = mid.filter((t) => !kw.has(t)).join(" ");
      if (!type)
        return null;
      return { type, name, visibility: mid.find((t) => ["public", "private", "internal"].includes(t)) ?? "internal", constant: mid.includes("constant"), immutable: mid.includes("immutable"), init, line: s };
    }
    function parseSolidity(source) {
      const src = stripComments(source);
      const warnings = [];
      const contracts = [];
      const re = /\b(abstract\s+contract|contract|interface|library)\s+(\w+)([^{;]*)\{/g;
      let m;
      while (m = re.exec(src)) {
        const open = m.index + m[0].length - 1;
        const close = matchBrace(src, open);
        if (close === -1) {
          warnings.push(`Could not find the end of ${m[2]}.`);
          break;
        }
        const kindRaw = m[1].replace(/\s+/g, " ");
        const kind = kindRaw === "abstract contract" ? "abstract" : kindRaw;
        const bases = (/\bis\b([^]*)$/.exec(m[3] ?? "")?.[1] ?? "").split(",").map((b) => b.trim().replace(/\(.*$/s, "")).filter(Boolean);
        const body = src.slice(open + 1, close);
        const info = { name: m[2], kind, bases, functions: [], modifiersDefined: [], vars: [], events: [], body };
        let depth = 0;
        let start = 0;
        for (let i = 0; i < body.length; i++) {
          const c = body[i];
          if (c === "{")
            depth++;
          else if (c === "}") {
            depth--;
            if (depth === 0) {
              const stmt = body.slice(start, i + 1).trim();
              start = i + 1;
              if (/^(function|constructor|receive|fallback)\b/.test(stmt)) {
                const f = parseFunction(stmt);
                if (f)
                  info.functions.push(f);
                else
                  warnings.push(`Skipped a function in ${info.name} it could not read.`);
              } else if (/^modifier\s+(\w+)/.test(stmt))
                info.modifiersDefined.push(/^modifier\s+(\w+)/.exec(stmt)[1]);
            }
          } else if (c === ";" && depth === 0) {
            const stmt = body.slice(start, i + 1).trim();
            start = i + 1;
            if (/^event\s+(\w+)/.test(stmt))
              info.events.push(stmt.replace(/\s+/g, " "));
            else if (/^function\b/.test(stmt)) {
              const f = parseFunction(stmt);
              if (f)
                info.functions.push(f);
            } else {
              const v = parseVar(stmt);
              if (v)
                info.vars.push(v);
            }
          }
        }
        contracts.push(info);
        re.lastIndex = close + 1;
      }
      if (contracts.length === 0 && source.trim())
        warnings.push("No contract found in this text.");
      return { contracts, warnings };
    }
  }
});

// packages/core/dist/src/diff.js
var require_diff = __commonJS({
  "packages/core/dist/src/diff.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.GULLY_CORE_FEES = void 0;
    exports2.feeAsBps = feeAsBps;
    exports2.diffSources = diffSources;
    exports2.renderReport = renderReport;
    var solidity_1 = require_solidity();
    exports2.GULLY_CORE_FEES = { builderBps: 30, capBps: 40, kre8TradeBps: 100, routerOffCoreBps: 15 };
    var FEE_NAME = /(fee|bps|tax|royalt|commission|rake)/i;
    var ACCESS_MODS = /^(only\w+|auth\w*|requiresAuth|whenNotPaused|isOwner|restricted)$/;
    var UPGRADE_SIGNALS = [
      [/\bdelegatecall\b/, "uses delegatecall"],
      [/\bselfdestruct\b/, "uses selfdestruct"],
      [/\bupgradeTo(AndCall)?\b/, "has an upgrade function"],
      [/\b_authorizeUpgrade\b/, "has an upgrade check"],
      [/\bUUPSUpgradeable|TransparentUpgradeableProxy|ERC1967\w*|Initializable\b/, "is built to be upgraded or proxied"]
    ];
    var byName = (xs) => new Map(xs.map((x) => [x.name, x]));
    var fnKey = (f) => `${f.kind === "function" ? f.name : f.kind}(${f.params})`;
    function num(init) {
      if (!init)
        return null;
      const m = /^\s*(\d[\d_]*)(\s*(?:\/|\*)\s*\d+)?/.exec(init.replace(/\(|\)/g, ""));
      if (!m)
        return null;
      return Number(m[1].replace(/_/g, ""));
    }
    function feeAsBps(name, value) {
      if (/bps/i.test(name))
        return value;
      if (/(pips|ppm)/i.test(name))
        return value / 100;
      return null;
    }
    function usesUpgrade(c) {
      const hay = c.bases.join(" ") + "\n" + c.body;
      return UPGRADE_SIGNALS.filter(([re]) => re.test(hay)).map(([, t]) => t);
    }
    function diffSources(oldSrc, newSrc) {
      const o = (0, solidity_1.parseSolidity)(oldSrc);
      const n = (0, solidity_1.parseSolidity)(newSrc);
      const findings2 = [];
      const add = (f) => findings2.push(f);
      const oc = byName(o.contracts);
      const nc = byName(n.contracts);
      const contractsAdded = [...nc.keys()].filter((k) => !oc.has(k));
      const contractsRemoved = [...oc.keys()].filter((k) => !nc.has(k));
      for (const [name, cn] of nc) {
        const co = oc.get(name);
        if (!co) {
          for (const s of usesUpgrade(cn))
            add({ severity: "attention", area: "upgrade", contract: name, title: "New contract " + s, detail: `${name} is new and ${s}.` });
          continue;
        }
        const fo = new Map(co.functions.map((f) => [fnKey(f), f]));
        const fn = new Map(cn.functions.map((f) => [fnKey(f), f]));
        for (const [k, f] of fn) {
          if (!fo.has(k) && f.selector) {
            const gated = f.modifiers.some((m) => ACCESS_MODS.test(m));
            add({
              severity: f.mutability === "payable" || !gated && f.mutability === "nonpayable" ? "attention" : "info",
              area: "interface",
              contract: name,
              title: `New ${f.visibility} function ${f.name}(${f.params})`,
              detail: `Selector ${f.selector}. ${f.mutability === "view" || f.mutability === "pure" ? "Read only." : gated ? `Restricted by ${f.modifiers.filter((m) => ACCESS_MODS.test(m)).join(", ")}.` : "Changes state and has no access modifier in the source: check who can call it."}`
            });
          }
        }
        for (const [k, f] of fo) {
          if (!fn.has(k) && f.selector)
            add({ severity: "attention", area: "interface", contract: name, title: `Removed function ${f.name}(${f.params})`, detail: `Selector ${f.selector} no longer exists. Callers and integrations that use it will fail.` });
        }
        for (const [k, f] of fn) {
          const p = fo.get(k);
          if (!p)
            continue;
          if (p.visibility !== f.visibility) {
            add({ severity: ["public", "external"].includes(f.visibility) ? "attention" : "info", area: "interface", contract: name, title: `${f.name}: visibility ${p.visibility} to ${f.visibility}`, detail: ["public", "external"].includes(f.visibility) ? "It can now be called from outside." : "It can no longer be called from outside." });
          }
          if (p.mutability !== f.mutability)
            add({ severity: f.mutability === "payable" ? "attention" : "info", area: "funds", contract: name, title: `${f.name}: ${p.mutability} to ${f.mutability}`, detail: f.mutability === "payable" ? "It now accepts native coin." : "Its state mutability changed." });
          const ap = p.modifiers.filter((m) => ACCESS_MODS.test(m));
          const af = f.modifiers.filter((m) => ACCESS_MODS.test(m));
          for (const m of ap)
            if (!af.includes(m))
              add({ severity: "look-closely", area: "access", contract: name, title: `${f.name}: ${m} removed`, detail: `The restriction ${m} is gone, so a wider set of callers may reach ${f.name}.` });
          for (const m of af)
            if (!ap.includes(m))
              add({ severity: "info", area: "access", contract: name, title: `${f.name}: ${m} added`, detail: `${f.name} is now restricted by ${m}.` });
        }
        for (const b of cn.bases)
          if (!co.bases.includes(b) && /(Ownable|AccessControl|Pausable)/.test(b))
            add({ severity: "attention", area: "access", contract: name, title: `Now inherits ${b}`, detail: "New admin powers may exist. List who holds them." });
        for (const b of co.bases)
          if (!cn.bases.includes(b) && /(Ownable|AccessControl)/.test(b))
            add({ severity: "look-closely", area: "access", contract: name, title: `No longer inherits ${b}`, detail: "Admin rights moved or removed: check that ownership and roles still work as intended." });
        const uo = new Set(usesUpgrade(co));
        for (const s of usesUpgrade(cn))
          if (!uo.has(s))
            add({ severity: "look-closely", area: "upgrade", contract: name, title: `Now ${s}`, detail: "This changes who can change the code after deployment." });
        for (const s of uo)
          if (!usesUpgrade(cn).includes(s))
            add({ severity: "info", area: "upgrade", contract: name, title: `No longer ${s}`, detail: "Check that existing deployments are not left without an upgrade path they rely on." });
        const upgradable = usesUpgrade(co).length > 0 || usesUpgrade(cn).length > 0;
        const slots = (c) => c.vars.filter((v) => !v.constant && !v.immutable);
        const so = slots(co);
        const sn = slots(cn);
        storageCompare(name, so, sn, upgradable, add);
        feeCompare(name, co, cn, add);
        const callValue = (c) => (c.body.match(/\.call\{\s*value\s*:/g) ?? []).length + (c.body.match(/\.(transfer|send)\(/g) ?? []).length;
        if (callValue(cn) > callValue(co))
          add({ severity: "attention", area: "funds", contract: name, title: "More native-coin transfers", detail: `${callValue(co)} before, ${callValue(cn)} now. Check recipients and reentrancy guards.` });
      }
      for (const r of contractsRemoved)
        add({ severity: "attention", area: "interface", contract: r, title: "Contract removed", detail: `${r} is not in the new source.` });
      const order = { "look-closely": 0, attention: 1, info: 2 };
      findings2.sort((a, b) => order[a.severity] - order[b.severity]);
      return { findings: findings2, contractsAdded, contractsRemoved, warnings: [...o.warnings, ...n.warnings] };
    }
    function storageCompare(name, so, sn, upgradable, add) {
      const prefixOk = so.every((v, i) => sn[i] && sn[i].name === v.name && sn[i].type === v.type);
      if (prefixOk) {
        if (sn.length > so.length)
          add({ severity: "info", area: "storage", contract: name, title: `${sn.length - so.length} state variable(s) added at the end`, detail: `Added: ${sn.slice(so.length).map((v) => v.name).join(", ")}. Appending is the safe way to grow storage in a proxy.` });
        return;
      }
      const changed = so.findIndex((v, i) => !sn[i] || sn[i].name !== v.name || sn[i].type !== v.type);
      add({
        severity: upgradable ? "look-closely" : "attention",
        area: "storage",
        contract: name,
        title: "State variable order or types changed",
        detail: `First difference at position ${changed + 1} (${so[changed]?.type} ${so[changed]?.name} before, ${sn[changed] ? sn[changed].type + " " + sn[changed].name : "nothing"} now). ${upgradable ? "In an upgradeable contract this can corrupt existing data: compare with the deployed layout (forge inspect <Contract> storage-layout)." : "A fresh deployment is fine; an already-deployed proxy would break."}`
      });
    }
    function feeCompare(name, co, cn, add) {
      const o = new Map(co.vars.filter((v) => FEE_NAME.test(v.name)).map((v) => [v.name, v]));
      for (const v of cn.vars.filter((x) => FEE_NAME.test(x.name))) {
        const p = o.get(v.name);
        const nv = num(v.init);
        const pv = p ? num(p.init) : null;
        if (nv === null)
          continue;
        if (p && pv === nv)
          continue;
        const bps = feeAsBps(v.name, nv);
        const ruleNote = bps === null ? "Unit not clear from the name: compare with the Gully Core schedule (builders 0.30%, core cap 0.40%) by hand." : bps > exports2.GULLY_CORE_FEES.capBps ? `${bps} bps is above the 0.40% (40 bps) cap Gully Core documents for builders. Gully's own surfaces (kre8) use their own schedule, for example 1% (100 bps) on trades.` : bps === exports2.GULLY_CORE_FEES.builderBps ? "30 bps matches the documented 0.30% builder fee." : `${bps} bps is within the 40 bps cap; the documented builder fee is 30 bps.`;
        add({ severity: bps !== null && bps > exports2.GULLY_CORE_FEES.capBps ? "look-closely" : "attention", area: "fees", contract: name, title: `${p ? "Fee value changed" : "New fee value"}: ${v.name}${p ? ` ${pv} to ${nv}` : ` = ${nv}`}`, detail: ruleNote });
      }
      const setter = (c) => new Set(c.functions.filter((f) => /^set\w*(fee|tax|bps)/i.test(f.name)).map((f) => f.name));
      const so = setter(co);
      for (const s of setter(cn))
        if (!so.has(s))
          add({ severity: "attention", area: "fees", contract: name, title: `New fee setter ${s}`, detail: "Fees can now be changed after deployment. Check who can call it, any cap and any notice period (Gully Core uses a 7-day raise notice)." });
    }
    function renderReport(r, opts = {}) {
      const max = opts.max ?? 25;
      const lines = [`### ${opts.title ?? "Gully contract diff summary"}`, ""];
      if (r.findings.length === 0)
        lines.push("No interface, access, upgrade, storage, fee or funds changes were detected by this reader. That does not mean there are none: it reads source text, it does not compile or run it.");
      else {
        const label = { "look-closely": "Look closely", attention: "Worth a check", info: "Note" };
        for (const f of r.findings.slice(0, max))
          lines.push(`- **${label[f.severity]}** (${f.area}, \`${f.contract}\`): ${f.title}. ${f.detail}`);
        if (r.findings.length > max)
          lines.push(`- ...and ${r.findings.length - max} more.`);
      }
      if (r.contractsAdded.length)
        lines.push("", `New contracts: ${r.contractsAdded.map((c) => "`" + c + "`").join(", ")}`);
      if (r.warnings.length)
        lines.push("", `Could not read: ${[...new Set(r.warnings)].slice(0, 5).join(" ")}`);
      lines.push("", "_Information only. This is not an audit and does not approve or block the change. Review the code and run your tests._");
      return lines.join("\n");
    }
  }
});

// packages/core/dist/src/auth.js
var require_auth = __commonJS({
  "packages/core/dist/src/auth.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.MemoryTokenStore = exports2.FileTokenStore = exports2.AuthError = exports2.DEVICE_DEFAULTS = void 0;
    exports2.startDeviceLogin = startDeviceLogin;
    exports2.pollDeviceLogin = pollDeviceLogin;
    exports2.currentToken = currentToken;
    var node_fs_1 = __importDefault(require("node:fs"));
    var node_os_1 = __importDefault(require("node:os"));
    var node_path_1 = __importDefault(require("node:path"));
    exports2.DEVICE_DEFAULTS = { issuer: "https://oriden.xyz", clientId: "gully-devtools", scope: "openid offline_access ask" };
    var AuthError = class extends Error {
      code;
      constructor(code, message) {
        super(message);
        this.code = code;
      }
    };
    exports2.AuthError = AuthError;
    async function startDeviceLogin(cfg = exports2.DEVICE_DEFAULTS, f = fetch) {
      const r = await f(`${cfg.issuer}/oauth2/device/auth`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: cfg.clientId, scope: cfg.scope }), redirect: "error" }).catch(() => {
        throw new AuthError("network", "Could not reach Oriden.");
      });
      if (r.status === 401)
        throw new AuthError("upstream", "Sign-in for this tool is not open yet. Everything else works without it.");
      if (!r.ok)
        throw new AuthError("upstream", `Oriden refused the sign-in request (${r.status}).`);
      const j = await r.json();
      return { deviceCode: j.device_code, userCode: j.user_code, verificationUri: j.verification_uri, verificationUriComplete: j.verification_uri_complete, expiresIn: Number(j.expires_in ?? 600), interval: Number(j.interval ?? 5) };
    }
    async function pollDeviceLogin(start, cfg = exports2.DEVICE_DEFAULTS, f = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now) {
      const deadline = now() + start.expiresIn * 1e3;
      let interval = Math.max(1, start.interval);
      while (now() < deadline) {
        await sleep(interval * 1e3);
        const r = await f(`${cfg.issuer}/oauth2/token`, {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:device_code", device_code: start.deviceCode, client_id: cfg.clientId }),
          redirect: "error"
        }).catch(() => {
          throw new AuthError("network", "Could not reach Oriden.");
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.access_token)
          return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: now() + Number(j.expires_in ?? 3600) * 1e3 };
        if (j.error === "authorization_pending")
          continue;
        if (j.error === "slow_down") {
          interval += 5;
          continue;
        }
        if (j.error === "access_denied")
          throw new AuthError("denied", "Sign-in was declined.");
        if (j.error === "expired_token")
          throw new AuthError("expired", "The code expired. Start again.");
        throw new AuthError("upstream", "Oriden returned an unexpected answer.");
      }
      throw new AuthError("expired", "The code expired. Start again.");
    }
    var FileTokenStore = class {
      file;
      constructor(file = node_path_1.default.join(node_os_1.default.homedir(), ".gully", "devtools-auth.json")) {
        this.file = file;
      }
      async load() {
        try {
          const j = JSON.parse(node_fs_1.default.readFileSync(this.file, "utf8"));
          return typeof j.accessToken === "string" ? j : null;
        } catch {
          return null;
        }
      }
      async save(t) {
        node_fs_1.default.mkdirSync(node_path_1.default.dirname(this.file), { recursive: true, mode: 448 });
        node_fs_1.default.writeFileSync(this.file, JSON.stringify(t), { mode: 384 });
      }
      async clear() {
        try {
          node_fs_1.default.rmSync(this.file);
        } catch {
        }
      }
    };
    exports2.FileTokenStore = FileTokenStore;
    var MemoryTokenStore = class {
      t = null;
      async load() {
        return this.t;
      }
      async save(t) {
        this.t = t;
      }
      async clear() {
        this.t = null;
      }
    };
    exports2.MemoryTokenStore = MemoryTokenStore;
    async function currentToken(store, now = Date.now()) {
      const t = await store.load();
      return t && t.expiresAt - 6e4 > now ? t.accessToken : void 0;
    }
  }
});

// packages/core/dist/src/workspace.js
var require_workspace = __commonJS({
  "packages/core/dist/src/workspace.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.CORE_SDK_PACKAGES = void 0;
    exports2.detectWorkspace = detectWorkspace;
    exports2.checkCoreIntegration = checkCoreIntegration;
    function detectWorkspace(f) {
      const has = (re) => f.files.some((p) => re.test(p));
      const frameworks = [];
      const notes = [];
      let pkg = {};
      try {
        pkg = f.packageJson ? JSON.parse(f.packageJson) : {};
      } catch {
        notes.push("package.json could not be read.");
      }
      const deps = { ...pkg.dependencies ?? {}, ...pkg.devDependencies ?? {} };
      if (has(/(^|\/)foundry\.toml$/))
        frameworks.push("foundry");
      if (has(/(^|\/)hardhat\.config\.(js|ts|cjs|mjs)$/) || deps.hardhat)
        frameworks.push("hardhat");
      if (has(/\.tsx?$/) || deps.typescript)
        frameworks.push("typescript");
      if (Object.keys(deps).some((d) => /^@(gullycore\/|gullylabs\/core-)/.test(d)))
        frameworks.push("gully-core-sdk");
      const hasSolidity = has(/\.sol$/);
      const testCommand = frameworks.includes("foundry") ? "forge test" : frameworks.includes("hardhat") ? "npx hardhat test" : null;
      if (hasSolidity && !testCommand)
        notes.push("Solidity files found but no Foundry or Hardhat config.");
      return { frameworks, hasSolidity, testCommand, notes };
    }
    exports2.CORE_SDK_PACKAGES = ["@gullycore/sdk", "@gullycore/connect", "@gullycore/widgets", "@gullycore/cli"];
    function checkCoreIntegration(packageJson, sourceText) {
      const items = [];
      let deps = {};
      try {
        const p = packageJson ? JSON.parse(packageJson) : {};
        deps = { ...p.dependencies ?? {}, ...p.devDependencies ?? {} };
      } catch {
        items.push({ label: "package.json", status: "attention", hint: "Could not be read." });
      }
      if (deps["@gullycore/sdk"])
        items.push({ label: "@gullycore/sdk installed", status: "ok" });
      else if (deps["@gullylabs/core-sdk"])
        items.push({ label: "Gully Core SDK", status: "attention", hint: "The package moved: npm i @gullycore/sdk" });
      else
        items.push({ label: "@gullycore/sdk installed", status: "missing", hint: "npm i @gullycore/sdk" });
      const hardAddr = sourceText.match(/0x[0-9a-fA-F]{40}/g) ?? [];
      items.push(hardAddr.length > 0 ? { label: "Contract addresses", status: "attention", hint: `${hardAddr.length} hard-coded address(es). Read addresses from the SDK address book or gullycore.xyz/manifest.json so they follow the manifest.` } : { label: "Contract addresses", status: "ok" });
      const feeLits = [...sourceText.matchAll(/\b(fee\w*|bps)\w*\s*[:=]\s*(\d+(\.\d+)?)/gi)];
      items.push(feeLits.length > 0 ? { label: "Fee values", status: "attention", hint: "Fee numbers are written in code. Take them from the manifest `fees` block: builders pay 0.30% on their pools, the core caps fees at 0.40%." } : { label: "Fee values", status: "ok" });
      const rpc = sourceText.match(/https?:\/\/[^\s"'`]*(rpc|infura|alchemy|publicnode)[^\s"'`]*/gi) ?? [];
      const other = rpc.some((u) => !/railhaus\.xyz|gullyrpc\.xyz/.test(u));
      items.push(other ? { label: "RPC endpoint", status: "attention", hint: "Another RPC host is used. Railhaus serves every Gully Core chain without a key: https://rpc.railhaus.xyz/open/evm/<chainId>." } : { label: "RPC endpoint", status: "ok" });
      return { ok: items.every((i) => i.status === "ok"), items };
    }
  }
});

// packages/core/dist/src/explain.js
var require_explain = __commonJS({
  "packages/core/dist/src/explain.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.describeAbi = describeAbi;
    exports2.describeSolidity = describeSolidity;
    exports2.explanationLines = explanationLines;
    exports2.explain = explain;
    var detect_1 = require_detect();
    var chains_1 = require_chains();
    var solidity_1 = require_solidity();
    function describeAbi(abi) {
      const out = [];
      for (const x of abi) {
        if (x.type === "function") {
          const params = (0, solidity_1.canonParams)((x.inputs ?? []).map((i) => i.type).join(","));
          const sig = `${x.name}(${params})`;
          const kind = x.stateMutability === "view" || x.stateMutability === "pure" ? "reads" : x.stateMutability === "payable" ? "changes state and accepts native coin" : "changes state";
          out.push(`${sig} ${(0, solidity_1.selectorOf)(sig)}: ${kind}`);
        } else if (x.type === "event")
          out.push(`event ${x.name}(${(x.inputs ?? []).map((i) => i.type).join(",")})`);
      }
      return out;
    }
    function describeSolidity(source) {
      const lines = [];
      const p = (0, solidity_1.parseSolidity)(source);
      for (const c of p.contracts) {
        lines.push(`${c.kind} ${c.name}${c.bases.length ? " is " + c.bases.join(", ") : ""}`);
        for (const f of c.functions.filter((f2) => f2.selector))
          lines.push(`  ${f.name}(${f.params}) ${f.selector} ${f.visibility} ${f.mutability}${f.modifiers.length ? " [" + f.modifiers.join(", ") + "]" : ""}`);
      }
      return { lines, notes: [...p.warnings] };
    }
    function explanationLines(e) {
      const lines = [e.summary.text, ""];
      for (const f of e.flows ?? [])
        if (f.amount)
          lines.push(`  Moves: ${f.amount} ${f.asset ?? ""}`.trimEnd());
      for (const f of e.facts.filter((f2) => f2.status === "ok"))
        lines.push(`  ${f.label}: ${f.display}`);
      const missing = e.facts.filter((f) => f.status !== "ok").map((f) => f.label);
      const notes = missing.length ? [`Not checked: ${missing.join(", ")}.`] : [];
      if (e.links?.[0])
        notes.push(`Explorer: ${e.links[0].url}`);
      return { lines, notes };
    }
    async function explain(input, client, o = {}) {
      const d = (0, detect_1.detect)(input);
      if (d.kind === "abi")
        return { kind: d.kind, title: "ABI", lines: describeAbi(d.value).slice(0, 40), notes: [], source: "local" };
      if (d.kind === "solidity")
        return { kind: d.kind, title: "Solidity source", ...describeSolidity(d.value), source: "local" };
      if (d.kind === "text")
        return { kind: d.kind, title: "Text", lines: ["Not a transaction hash, address, call data, ABI or Solidity source."], notes: [], source: "local" };
      const e = await client.explain(d.kind === "tx" ? { input: d.value, ...o.chainId ? { chainId: o.chainId } : {} } : d.kind === "address" ? { input: d.value, chainId: o.chainId ?? chains_1.DEFAULT_CHAIN } : { data: d.value, chainId: o.chainId ?? chains_1.DEFAULT_CHAIN });
      return { kind: d.kind, title: e.headline, ...explanationLines(e), source: client.kind, data: e };
    }
  }
});

// packages/core/dist/src/index.js
var require_src = __commonJS({
  "packages/core/dist/src/index.js"(exports2) {
    "use strict";
    var __createBinding = exports2 && exports2.__createBinding || (Object.create ? (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    }) : (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      o[k2] = m[k];
    }));
    var __exportStar = exports2 && exports2.__exportStar || function(m, exports3) {
      for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports3, p)) __createBinding(exports3, m, p);
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.VERSION = void 0;
    __exportStar(require_chains(), exports2);
    __exportStar(require_api(), exports2);
    __exportStar(require_samples(), exports2);
    __exportStar(require_detect(), exports2);
    __exportStar(require_safety(), exports2);
    __exportStar(require_ask(), exports2);
    __exportStar(require_solidity(), exports2);
    __exportStar(require_diff(), exports2);
    __exportStar(require_auth(), exports2);
    __exportStar(require_workspace(), exports2);
    __exportStar(require_explain(), exports2);
    exports2.VERSION = "0.2.0";
  }
});

// packages/checks/dist/src/util.js
var require_util = __commonJS({
  "packages/checks/dist/src/util.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.ALLOW_MARK = exports2.isTest = exports2.isWeb = exports2.isCode = exports2.isSol = exports2.ext = exports2.lineAt = void 0;
    exports2.mk = mk;
    exports2.stripCodeComments = stripCodeComments;
    exports2.lineIsAllowed = lineIsAllowed;
    var lineAt = (text, index) => text.slice(0, index).split("\n").length;
    exports2.lineAt = lineAt;
    function mk(module3, rule, severity, f, index, title, detail) {
      return { module: module3, rule, severity, path: f.path, line: index === null ? 0 : (0, exports2.lineAt)(f.text, index), title, detail };
    }
    var ext = (p) => (/\.([A-Za-z0-9]+)$/.exec(p)?.[1] ?? "").toLowerCase();
    exports2.ext = ext;
    var isSol = (p) => (0, exports2.ext)(p) === "sol";
    exports2.isSol = isSol;
    var isCode = (p) => ["ts", "tsx", "js", "jsx", "mjs", "cjs", "vue", "svelte", "py", "go", "rs", "kt", "swift", "cs", "java", "php", "rb"].includes((0, exports2.ext)(p));
    exports2.isCode = isCode;
    var isWeb = (p) => ["html", "htm", "ts", "tsx", "js", "jsx", "mjs", "vue", "svelte", "php", "liquid", "njk", "astro", "mdx"].includes((0, exports2.ext)(p));
    exports2.isWeb = isWeb;
    var isTest = (p) => /(^|\/)(test|tests|__tests__|fixtures?|examples?|docs?)\//i.test(p) || /\.(test|spec)\./.test(p);
    exports2.isTest = isTest;
    function stripCodeComments(text) {
      return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, p1) => p1 + " ".repeat(m.length - p1.length));
    }
    exports2.ALLOW_MARK = /gully-allow/;
    function lineIsAllowed(text, index) {
      const s = text.lastIndexOf("\n", index) + 1;
      const e = text.indexOf("\n", index);
      return exports2.ALLOW_MARK.test(text.slice(s, e === -1 ? void 0 : e));
    }
  }
});

// packages/checks/dist/src/modules.js
var require_modules = __commonJS({
  "packages/checks/dist/src/modules.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.lineAt = exports2.idRules = exports2.payRules = exports2.rpcRules = exports2.swoopRules = exports2.coreRules = exports2.HOOK_FLAG_BIT = exports2.webRules = exports2.secretsRules = void 0;
    var devtools_core_1 = require_src();
    var util_1 = require_util();
    Object.defineProperty(exports2, "lineAt", { enumerable: true, get: function() {
      return util_1.lineAt;
    } });
    exports2.secretsRules = [
      (f) => {
        const out = [];
        if (/(^|\/)\.env(\.example|\.sample|\.template)$/.test(f.path))
          return out;
        const rules = [
          [/(["'`])0x[0-9a-fA-F]{64}\1/g, "secrets.hex-32", "A 32-byte hex string is written in quotes. If it is a private key, remove it, rotate it, and load it from the environment."],
          [/^\s*(?:export\s+)?[A-Z0-9_]*(?:PRIVATE_KEY|MNEMONIC|SEED_PHRASE|SECRET_KEY)[A-Z0-9_]*\s*[=:]\s*["']?[^\s"'#]{8,}/gim, "secrets.env-assignment", "A secret-named variable has a value in this file. Keep values out of the repository and rotate this one."],
          [/\bBearer\s+[A-Za-z0-9._~+\/-]{24,}/g, "secrets.bearer", "A bearer token is written in the file. Rotate it and read it from the environment."],
          [/\b(?:sk|gk|gly|rk_live|rk_test)[-_][A-Za-z0-9]{20,}\b/g, "secrets.api-key", "A key-shaped string is written in the file. Rotate it and read it from the environment."],
          [/\b(?:[a-z]{3,8}\s+){11}[a-z]{3,8}\b(?=["'`]\s*[;,)]?\s*$)/gm, "secrets.seed-phrase", "A line of twelve plain words in quotes looks like a seed phrase. If it is one, treat it as exposed."]
        ];
        for (const [re, rule, detail] of rules) {
          for (const m of f.text.matchAll(re)) {
            if ((0, util_1.lineIsAllowed)(f.text, m.index))
              continue;
            out.push((0, util_1.mk)("secrets", rule, "look-closely", f, m.index, "Possible secret in the file", detail));
          }
        }
        return out;
      }
    ];
    exports2.webRules = [
      (f) => {
        if (!(0, util_1.isWeb)(f.path))
          return [];
        const out = [];
        for (const m of f.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'](https?:)?\/\/([^"'\/]+)[^"']*["'][^>]*>/gi)) {
          if ((0, util_1.lineIsAllowed)(f.text, m.index))
            continue;
          if (/\bintegrity\s*=/i.test(m[0]))
            continue;
          out.push((0, util_1.mk)("web", "web.script-no-sri", "attention", f, m.index, `Script from ${m[2]} has no integrity attribute`, "Add integrity and crossorigin so a changed file is not run. Pin the file version first."));
        }
        return out;
      }
    ];
    var FEE_NAME = /(fee|tax)\w*(bps|pips)\b|\b\w*(bps|pips)\w*fee|fee_?bps|feebps|FEE_BPS/i;
    var HOOK_BITS = ["beforeInitialize", "afterInitialize", "beforeAddLiquidity", "afterAddLiquidity", "beforeRemoveLiquidity", "afterRemoveLiquidity", "beforeSwap", "afterSwap", "beforeDonate", "afterDonate", "beforeSwapReturnDelta", "afterSwapReturnDelta", "afterAddLiquidityReturnDelta", "afterRemoveLiquidityReturnDelta"];
    exports2.HOOK_FLAG_BIT = Object.fromEntries(HOOK_BITS.map((n, i) => [n, i]));
    exports2.coreRules = [
      (f) => {
        const out = [];
        const code = (0, util_1.isSol)(f.path) || (0, util_1.isCode)(f.path);
        if (!code)
          return out;
        const text = (0, util_1.stripCodeComments)(f.text);
        for (const m of text.matchAll(/\b([A-Za-z_]\w*)\s*(?:=|:)\s*(\d{1,6})\b/g)) {
          if (!FEE_NAME.test(m[1]) || (0, util_1.lineIsAllowed)(f.text, m.index))
            continue;
          const v = Number(m[2]);
          if (/bps/i.test(m[1])) {
            if (v > 40)
              out.push((0, util_1.mk)("core", "core.fee-above-cap", "look-closely", f, m.index, `${m[1]} = ${v} bps is above the 40 bps cap`, "Gully Core documents a 0.30% (30 bps) builder fee and a 0.40% (40 bps) cap, set by the chain's Safe. Gully's own surfaces (kre8) use their own schedule. Take fee numbers from the manifest."));
            else if (!(0, util_1.isSol)(f.path))
              out.push((0, util_1.mk)("core", "core.fee-hardcoded", "info", f, m.index, `${m[1]} = ${v} is written in code`, "Read the fee from the manifest `fees` block (gullycore.xyz/manifest.json) so it follows the Safe."));
          }
        }
        if (!(0, util_1.isSol)(f.path) && !(0, util_1.isTest)(f.path)) {
          const addrs = [...text.matchAll(/(["'`])(0x[0-9a-fA-F]{40})\1/g)].filter((m) => !(0, util_1.lineIsAllowed)(f.text, m.index));
          if (addrs.length > 0)
            out.push((0, util_1.mk)("core", "core.hardcoded-address", "attention", f, addrs[0].index, `${addrs.length} contract address(es) written in code`, "Read Gully Core addresses from the manifest or the SDK address book so they follow redeploys. Mark intended ones with gully-allow."));
        }
        if ((0, util_1.isCode)(f.path) && !(0, util_1.isTest)(f.path) && /\b(writeContract|sendTransaction|\.send\()/.test(text) && !/\b(simulateContract|estimateGas|callStatic|eth_call|staticCall|simulate)/.test(text)) {
          const m = /\b(writeContract|sendTransaction)/.exec(text);
          if (m)
            out.push((0, util_1.mk)("core", "core.no-simulate", "info", f, m.index, "A transaction is sent without a simulation in this file", "Simulate first (simulateContract or an eth_call) so a revert is a message, not a lost fee."));
        }
        return out;
      },
      // hook permission bitmap vs implemented hooks
      (f) => {
        if (!(0, util_1.isSol)(f.path))
          return [];
        const out = [];
        const m = /_hooksRegistrationBitmapFrom\s*\(\s*Permissions\s*\(\s*\{([\s\S]*?)\}\s*\)\s*\)/.exec((0, util_1.stripCodeComments)(f.text));
        if (!m)
          return out;
        const set = new Set([...m[1].matchAll(/(\w+)\s*:\s*true/g)].map((x) => x[1]));
        const parsed = (0, devtools_core_1.parseSolidity)(f.text);
        const fns = new Set(parsed.contracts.flatMap((c) => c.functions.map((x) => x.name)));
        for (const flag of set) {
          if (!(flag in exports2.HOOK_FLAG_BIT)) {
            out.push((0, util_1.mk)("core", "core.hook-unknown-flag", "attention", f, m.index, `Unknown hook permission ${flag}`, "This name is not a known Gully Core hook permission. Check the spelling against the hook base contract."));
            continue;
          }
          if (!fns.has(flag))
            out.push((0, util_1.mk)("core", "core.hook-flag-no-function", "look-closely", f, m.index, `Hook permission ${flag} is on but the function is not defined here`, "The pool manager will call a hook function that this file does not implement (it may come from a parent contract: check it)."));
          if (/ReturnDelta/.test(flag))
            out.push((0, util_1.mk)("core", "core.hook-return-delta", "look-closely", f, m.index, `${flag} lets the hook change the amounts a swap or liquidity change pays`, "Return-delta hooks move user funds. Keep them rare, simulate every path, and have them reviewed."));
        }
        for (const fn of fns) {
          if (fn in exports2.HOOK_FLAG_BIT && !set.has(fn))
            out.push((0, util_1.mk)("core", "core.hook-function-not-registered", "attention", f, m.index, `${fn} is defined but its permission is not turned on`, "The pool manager will never call it. Turn the permission on in the bitmap or remove the function."));
        }
        return out;
      }
    ];
    var SWOOP_DENY = /(^|\/)(checkout|claim|swap|buy|sell|wallet|sign-?in|login|auth|connect|payment|pay|withdraw|deposit|approve|send)(\/|\.|-|_|$)/i;
    exports2.swoopRules = [
      (f) => {
        if (!(0, util_1.isWeb)(f.path))
          return [];
        const out = [];
        const tags = [...f.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']*swoopads\.xyz\/t[^"']*)["'][^>]*>/gi)];
        for (const t of tags) {
          if ((0, util_1.lineIsAllowed)(f.text, t.index))
            continue;
          const src = t[1];
          if (/\/t\.js(\?|$)/.test(src))
            out.push((0, util_1.mk)("swoop", "swoop.tag-unpinned", "attention", f, t.index, "Swoop tag loads the floating latest file", "Use the pinned file (https://swoopads.xyz/t/1.1.0.js) with its SRI hash from docs.swoopads.xyz/tag."));
          if (!/\bintegrity\s*=/i.test(t[0]) || !/\bcrossorigin\b/i.test(t[0]))
            out.push((0, util_1.mk)("swoop", "swoop.tag-no-sri", "attention", f, t.index, "Swoop tag has no integrity and crossorigin attributes", 'Copy the exact tag from docs.swoopads.xyz/tag, with integrity (sha384) and crossorigin="anonymous".'));
          if (SWOOP_DENY.test(f.path) && !(0, util_1.isTest)(f.path))
            out.push((0, util_1.mk)("swoop", "swoop.deny-page", "look-closely", f, t.index, "Sponsor unit on a money or sign-in page", "Spots never go on checkout, claim, swap, wallet or sign-in pages. Remove the unit from this page."));
        }
        if (tags.length > 0) {
          for (const m of f.text.matchAll(/http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*content\s*=\s*["']([^"']*)["']/gi)) {
            const csp = m[1];
            const script = /script-src([^;]*)/.exec(csp)?.[1] ?? "";
            const frame = /(?:frame-src|child-src|default-src)([^;]*)/.exec(csp)?.[1] ?? "";
            if (script && !/swoopads\.xyz/.test(script))
              out.push((0, util_1.mk)("swoop", "swoop.csp-script", "attention", f, m.index, "CSP script-src does not allow swoopads.xyz", "Add https://swoopads.xyz to script-src and frame-src, or the unit will not load."));
            if (frame && !/swoopads\.xyz|https:/.test(frame))
              out.push((0, util_1.mk)("swoop", "swoop.csp-frame", "attention", f, m.index, "CSP frame-src does not allow swoopads.xyz", "The unit runs in a sandboxed frame from swoopads.xyz: allow it in frame-src."));
          }
        }
        for (const m of f.text.matchAll(/<iframe\b[^>]*\bsrc\s*=\s*["'][^"']*swoopads\.xyz[^"']*["'][^>]*>/gi)) {
          if (!/\bsandbox\b/i.test(m[0]))
            out.push((0, util_1.mk)("swoop", "swoop.iframe-no-sandbox", "attention", f, m.index, "Swoop frame has no sandbox attribute", 'Use the tag (it sandboxes the unit) or add sandbox="allow-scripts".'));
          if (/sandbox\s*=\s*["'][^"']*allow-same-origin[^"']*allow-scripts|sandbox\s*=\s*["'][^"']*allow-scripts[^"']*allow-same-origin/i.test(m[0]))
            out.push((0, util_1.mk)("swoop", "swoop.sandbox-too-open", "look-closely", f, m.index, "Sandbox allows scripts and same-origin together", "That pair lets framed code remove its own sandbox. Drop allow-same-origin."));
        }
        for (const m of f.text.matchAll(/href\s*=\s*["'](https?:\/\/(?:www\.)?swoopads\.xyz[^"']*)["']/gi)) {
          if (!/utm_source=/.test(m[1]) && !/\/(t|docs)\b/.test(m[1]))
            out.push((0, util_1.mk)("swoop", "swoop.link-no-utm", "info", f, m.index, "Link to swoopads.xyz has no utm_source", "Add utm_source (your site), utm_medium and utm_campaign so you can see what works. UTM tags belong only on swoopads.xyz links."));
        }
        return out;
      },
      (f) => {
        if ((0, util_1.ext)(f.path) !== "html" && (0, util_1.ext)(f.path) !== "htm")
          return [];
        if (!/<head[\s>]/i.test(f.text) || !/swoopads\.xyz/.test(f.text))
          return [];
        const need = ["og:title", "og:description", "og:image", "twitter:card"].filter((k) => !new RegExp(`(property|name)\\s*=\\s*["']${k}["']`, "i").test(f.text));
        return need.length ? [(0, util_1.mk)("swoop", "swoop.link-preview", "info", f, null, `Link preview tags missing: ${need.join(", ")}`, "Pages that carry Swoop placements get shared; add Open Graph and Twitter card tags so previews look right.")] : [];
      },
      (f) => {
        if (!(0, util_1.isCode)(f.path) || (0, util_1.isTest)(f.path))
          return [];
        const out = [];
        const t = f.text;
        const m = /x-gully-signature/i.exec(t);
        if (!m)
          return out;
        if (!/(timingSafeEqual|compare_digest|ConstantTimeCompare|hash_equals|constant_time_compare)/.test(t))
          out.push((0, util_1.mk)("swoop", "swoop.postback-unsafe-compare", "look-closely", f, m.index, "Postback signature is not compared in constant time", "Compare the HMAC with timingSafeEqual (Node), hmac.compare_digest (Python) or equivalent."));
        if (!/(x-gully-timestamp)/i.test(t) || !/\b300\b/.test(t))
          out.push((0, util_1.mk)("swoop", "swoop.postback-no-replay-check", "attention", f, m.index, "Postback has no timestamp window check", "Reject X-Gully-Timestamp more than 300 s from your clock and never accept the same X-Gully-Nonce twice."));
        if (!/(x-gully-event-id)/i.test(t))
          out.push((0, util_1.mk)("swoop", "swoop.postback-no-dedupe", "info", f, m.index, "Postback is not deduplicated on X-Gully-Event-Id", "Retries carry the same event id: use it as your idempotency key."));
        if (/JSON\.stringify\s*\(\s*req\.body/.test(t))
          out.push((0, util_1.mk)("swoop", "swoop.postback-parsed-body", "attention", f, m.index, "Signature computed over a re-serialised body", "Verify over the raw request bytes (timestamp.nonce.rawBody), not over JSON.stringify of the parsed body."));
        return out;
      }
    ];
    exports2.rpcRules = [
      (f) => {
        const out = [];
        if (/\.(lock|min\.js|map)$/.test(f.path))
          return out;
        for (const m of f.text.matchAll(/https?:\/\/rpc\.(?:railhaus|gullyrpc)\.xyz\/([A-Za-z0-9_-]+)\/evm\/\d+/g)) {
          const seg = m[1];
          if (/^(open|gullychain|gully-internal)$/.test(seg) || (0, util_1.lineIsAllowed)(f.text, m.index))
            continue;
          if (/[0-9]/.test(seg) && seg.length >= 16)
            out.push((0, util_1.mk)("rpc", "rpc.key-in-url", "look-closely", f, m.index, "A Railhaus project key is written in a URL", "Keys belong in the environment, not in code. Rotate it in the portal. The keyless URL is https://rpc.railhaus.xyz/open/evm/<chainId>."));
        }
        for (const m of f.text.matchAll(/[?&](?:api_?key|apikey|key)=([A-Za-z0-9_-]{16,})/gi)) {
          if (!/railhaus|gully/i.test(f.text.slice(Math.max(0, m.index - 160), m.index)))
            continue;
          out.push((0, util_1.mk)("rpc", "rpc.key-in-query", "look-closely", f, m.index, "An API key is written in a query string", "Send keys in a header from the environment and rotate this one."));
        }
        for (const m of f.text.matchAll(/["']?method["']?\s*:\s*["'](eth_getBalance|eth_getTransactionCount|eth_getCode|eth_getStorageAt|eth_call|eth_getTransactionByHash|eth_getTransactionReceipt)["'][\s\S]{0,120}?["']?params["']?\s*:\s*\[\s*(null|undefined)\b/g)) {
          out.push((0, util_1.mk)("rpc", "rpc.null-required-arg", "look-closely", f, m.index, `${m[1]} is called with a null first argument`, "The node answers an error or a wrong value. Validate the address or hash before the call."));
        }
        for (const m of f.text.matchAll(/\b(?:getBalance|getTransactionCount|getCode|getTransactionReceipt)\s*\(\s*(?:null|undefined)\s*[,)]/g)) {
          out.push((0, util_1.mk)("rpc", "rpc.null-required-arg", "look-closely", f, m.index, "A read is called with null or undefined", "Validate the address or hash before the call."));
        }
        for (const m of f.text.matchAll(/\bgetLogs\s*\(\s*\{[^}]*\b(?:address|fromBlock)\s*:\s*(?:undefined|null)/g)) {
          out.push((0, util_1.mk)("rpc", "rpc.logs-null-filter", "attention", f, m.index, "getLogs has a null or undefined filter field", "An empty filter can scan the whole chain. Set address and a bounded block range (Railhaus limits ranges)."));
        }
        return out;
      }
    ];
    exports2.payRules = [
      (f) => {
        if (!(0, util_1.isCode)(f.path) || (0, util_1.isTest)(f.path))
          return [];
        const t = f.text;
        const out = [];
        const handler = /(webhooks?\/(?:gully-?pay|tendra)|(?:gullypay|tendra)[-_]?webhook|x-gullypay-event\b)/i.exec(t);
        if (!handler)
          return out;
        const sigHdr = /x-gullypay-(timestamped-)?signature/i.exec(t);
        if (!sigHdr)
          return [(0, util_1.mk)("pay", "pay.webhook-no-verify", "look-closely", f, handler.index, "Tendra webhook handler does not check a signature", "Verify X-GullyPay-Timestamped-Signature on the raw body before trusting the event. Without it anyone can forge a paid order.")];
        if (!/(timingSafeEqual|compare_digest|ConstantTimeCompare|hash_equals|hmac\.Equal)/.test(t))
          out.push((0, util_1.mk)("pay", "pay.compare-unsafe", "look-closely", f, sigHdr.index, "Signature is not compared in constant time", "Use crypto.timingSafeEqual (Node) or hmac.compare_digest (Python) on equal-length buffers."));
        if (!/x-gullypay-timestamped-signature/i.test(t))
          out.push((0, util_1.mk)("pay", "pay.no-timestamp", "attention", f, sigHdr.index, "No replay protection (timestamped signature unused)", 'Use X-GullyPay-Timestamped-Signature: t=<unix>,v1=<hmac of "t.body">, and refuse t more than 5 minutes from your clock.'));
        if (/JSON\.stringify\s*\(\s*req\.body/.test(t) || /createHmac[\s\S]{0,80}update\s*\(\s*JSON\.stringify/.test(t))
          out.push((0, util_1.mk)("pay", "pay.parsed-body-hmac", "attention", f, sigHdr.index, "Signature computed over a re-serialised body", "Use the raw body (express.raw) so the bytes match what Tendra signed."));
        if (!/x-gullypay-event-id|event\.id|evt\.id|\.id\b[\s\S]{0,40}(seen|processed|dedupe|idempot)/i.test(t))
          out.push((0, util_1.mk)("pay", "pay.no-dedupe", "info", f, handler.index, "Events are not deduplicated", "Deliveries retry with the same X-GullyPay-Event-Id. Store it and ignore repeats."));
        if (/checkout\.session\.completed/.test(t) && !/(amount|status\s*===?\s*['"]completed)/.test(t))
          out.push((0, util_1.mk)("pay", "pay.fulfil-unchecked", "info", f, handler.index, "Order is fulfilled without checking amount or status", "Check status is completed and the amount equals your order before fulfilling."));
        return out;
      }
    ];
    exports2.idRules = [
      (f) => {
        const out = [];
        for (const m of f.text.matchAll(/<script\b[^>]*\bsrc\s*=\s*["'](https?:\/\/(?:oriden|gullyid)\.xyz\/sdk(?:\/v1)?\.js[^"']*)["'][^>]*>/gi)) {
          if (!/[?&]v=\d|\/v\d+\.\d+\.\d+\.js/.test(m[1]))
            out.push((0, util_1.mk)("id", "id.sdk-floating", "attention", f, m.index, "Oriden SDK loads a floating file", "Pin a version (https://oriden.xyz/sdk/v1.15.0.js) and add integrity: the floating file can be cached for hours and changes under you."));
        }
        for (const m of f.text.matchAll(/redirect_?uri["']?\s*[:=]\s*["'`]([^"'`]+)["'`]/gi)) {
          const u = m[1];
          if (/\*/.test(u))
            out.push((0, util_1.mk)("id", "id.redirect-wildcard", "look-closely", f, m.index, "Redirect URI contains a wildcard", "Register and send exact redirect URIs only."));
          else if (/^http:\/\//i.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(u))
            out.push((0, util_1.mk)("id", "id.redirect-http", "look-closely", f, m.index, "Redirect URI is plain http", "Use https for every redirect URI except localhost."));
        }
        if (/(oriden|gullyid)\.xyz\/sdk/.test(f.text)) {
          for (const m of f.text.matchAll(/http-equiv\s*=\s*["']Content-Security-Policy["'][^>]*content\s*=\s*["']([^"']*)["']/gi)) {
            const script = /script-src([^;]*)/.exec(m[1])?.[1] ?? "";
            if (script && !/(oriden|gullyid)\.xyz/.test(script))
              out.push(
                // names-gate: both hosts serve the SDK
                (0, util_1.mk)("id", "id.csp", "attention", f, m.index, "CSP script-src does not allow oriden.xyz", "Add https://oriden.xyz to script-src (and connect-src) so the sign-in SDK loads.")
              );
          }
        }
        return out;
      }
    ];
  }
});

// packages/checks/dist/src/tools.js
var require_tools = __commonJS({
  "packages/checks/dist/src/tools.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.AIRDROP_MAX_RECIPIENTS = exports2.multisigRule = exports2.MULTISIG_CHAINS = void 0;
    exports2.validateSafeBatch = validateSafeBatch;
    exports2.checkAirdropCsv = checkAirdropCsv;
    exports2.payTimestampedSignature = payTimestampedSignature;
    exports2.payPlainSignature = payPlainSignature;
    exports2.verifyPayTimestamped = verifyPayTimestamped;
    exports2.buildPayDelivery = buildPayDelivery;
    exports2.sendLocalWebhook = sendLocalWebhook;
    exports2.startLocalReceiver = startLocalReceiver;
    exports2.swoopPostbackSignature = swoopPostbackSignature;
    exports2.verifySwoopPostback = verifySwoopPostback;
    var node_crypto_1 = __importDefault(require("node:crypto"));
    var node_http_1 = __importDefault(require("node:http"));
    var util_1 = require_util();
    exports2.MULTISIG_CHAINS = { "99901": "Kinetiq Elysium", "6714": "Anubis Network", "4663": "Robinhood Chain", "8453": "Base", "56": "BNB Chain" };
    var ADDR = /^0x[0-9a-fA-F]{40}$/;
    var ZERO = /^0x0{40}$/;
    var RISKY_SELECTORS = {
      "0xf2fde38b": "transferOwnership(address)",
      "0x3659cfe6": "upgradeTo(address)",
      "0x4f1ef286": "upgradeToAndCall(address,bytes)",
      "0x715018a6": "renounceOwnership()",
      "0x095ea7b3": "approve(address,uint256)",
      "0xe19a9dd9": "setGuard(address)",
      "0x0d582f13": "addOwnerWithThreshold(address,uint256)",
      "0xf8dc5dd9": "removeOwner(address,address,uint256)"
    };
    function validateSafeBatch(text) {
      const issues = [];
      const add = (severity, where, message) => issues.push({ severity, where, message });
      let j;
      try {
        j = JSON.parse(text);
      } catch {
        return { ok: false, issues: [{ severity: "look-closely", where: "file", message: "Not valid JSON." }], txCount: 0 };
      }
      if (typeof j?.chainId !== "string" || !/^\d+$/.test(j.chainId))
        add("look-closely", "chainId", 'chainId must be a decimal string, for example "4663".');
      else if (!exports2.MULTISIG_CHAINS[j.chainId])
        add("attention", "chainId", `Chain ${j.chainId} is not one of the Morion Safe chains (${Object.entries(exports2.MULTISIG_CHAINS).map(([k, v]) => `${k} ${v}`).join(", ")}).`);
      if (!j?.version)
        add("info", "version", 'No version field (Transaction Builder writes "1.0").');
      if (!Array.isArray(j?.transactions) || j.transactions.length === 0)
        return { ok: false, issues: [...issues, { severity: "look-closely", where: "transactions", message: "No transactions in the batch." }], txCount: 0 };
      if (j.transactions.length > 100)
        add("attention", "transactions", `${j.transactions.length} transactions in one batch: large batches can exceed the block gas limit when executed.`);
      j.transactions.forEach((t, i) => {
        const w = `transactions[${i}]`;
        if (typeof t?.to !== "string" || !ADDR.test(t.to))
          add("look-closely", `${w}.to`, "to must be a 0x address (42 characters).");
        else if (ZERO.test(t.to))
          add("look-closely", `${w}.to`, "to is the zero address.");
        if (typeof t?.value !== "string" || !/^\d+$/.test(t.value))
          add("look-closely", `${w}.value`, 'value must be a decimal string in wei, for example "0".');
        const data = t?.data;
        if (data !== null && data !== void 0) {
          if (typeof data !== "string" || !/^0x([0-9a-fA-F]{2})*$/.test(data))
            add("look-closely", `${w}.data`, "data must be 0x followed by whole bytes (an even number of hex characters), or null.");
          else if (data.length > 2 && data.length < 10)
            add("look-closely", `${w}.data`, "data is shorter than a 4-byte function selector.");
          else if (data.length >= 10) {
            const risky = RISKY_SELECTORS[data.slice(0, 10).toLowerCase()];
            if (risky)
              add("attention", `${w}.data`, `Calls ${risky}: confirm it is intended, and who ends up in control.`);
          }
        }
        if ((data === null || data === void 0 || data === "0x") && t?.value === "0")
          add("info", w, "No data and no value: this transaction does nothing.");
        if (t?.contractMethod && Array.isArray(t.contractMethod.inputs) && t.contractInputsValues && Object.keys(t.contractInputsValues).length !== t.contractMethod.inputs.length)
          add("attention", `${w}.contractInputsValues`, "The number of input values does not match the method inputs.");
      });
      if (!j?.meta?.name)
        add("info", "meta.name", "Give the batch a name so signers know what they approve.");
      return { ok: !issues.some((x) => x.severity === "look-closely"), issues, txCount: j.transactions.length };
    }
    var multisigRule = (f) => {
      if (!/\.json$/i.test(f.path) || !/"transactions"\s*:/.test(f.text) || !/"chainId"\s*:/.test(f.text))
        return [];
      const r = validateSafeBatch(f.text);
      return r.issues.map((i) => (0, util_1.mk)("multisig", "multisig.batch", i.severity, f, null, `Batch ${i.where}`, i.message));
    };
    exports2.multisigRule = multisigRule;
    exports2.AIRDROP_MAX_RECIPIENTS = 500;
    function parseAmountExact(text, decimals) {
      const m = /^(\d+)(?:\.(\d+))?$/.exec(text.trim());
      if (!m)
        return null;
      const frac = m[2] ?? "";
      if (frac.length > decimals)
        return null;
      return BigInt(m[1] + frac.padEnd(decimals, "0"));
    }
    function checkAirdropCsv(csv, opts = {}) {
      const decimals = opts.decimals ?? 18;
      const max = opts.max ?? exports2.AIRDROP_MAX_RECIPIENTS;
      const issues = [];
      const seen = /* @__PURE__ */ new Map();
      let rows = 0;
      let total = 0n;
      csv.split(/\r?\n/).forEach((raw, i) => {
        const line = raw.trim();
        if (!line || line.startsWith("#"))
          return;
        const parts = line.split(/[,;\t]/).map((s) => s.trim().replace(/^"|"$/g, ""));
        if (rows === 0 && !/^0x/i.test(parts[0] ?? "") && /address|wallet/i.test(parts[0] ?? "")) {
          rows = 0;
          return;
        }
        rows++;
        const [addr, amt] = parts;
        if (parts.length < 2)
          return void issues.push({ line: i + 1, message: "Expected two columns: address,amount." });
        if (!ADDR.test(addr ?? ""))
          return void issues.push({ line: i + 1, message: "Not a 0x address (42 characters)." });
        if (ZERO.test(addr))
          issues.push({ line: i + 1, message: "Zero address cannot claim." });
        const v = parseAmountExact(amt ?? "", decimals);
        if (v === null)
          return void issues.push({ line: i + 1, message: `Amount must be a plain decimal with at most ${decimals} decimals (no commas, no exponent).` });
        if (v === 0n)
          issues.push({ line: i + 1, message: "Amount is zero." });
        const k = addr.toLowerCase();
        if (seen.has(k))
          issues.push({ line: i + 1, message: `Duplicate of line ${seen.get(k)}: merge the amounts into one row.` });
        else
          seen.set(k, i + 1);
        total += v;
      });
      if (rows === 0)
        issues.push({ line: 0, message: "No recipients found." });
      if (rows > max)
        issues.push({ line: 0, message: `${rows} recipients is over the ${max} limit for one airdrop. Split it or use the SDK for bigger lists.` });
      return { recipients: rows, uniqueRecipients: seen.size, totalBaseUnits: total, issues, ok: issues.length === 0 };
    }
    function payTimestampedSignature(secret, body, t = Math.floor(Date.now() / 1e3)) {
      return `t=${t},v1=${node_crypto_1.default.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
    }
    function payPlainSignature(secret, body) {
      return node_crypto_1.default.createHmac("sha256", secret).update(body, "utf8").digest("hex");
    }
    function verifyPayTimestamped(header, body, secret, now = Math.floor(Date.now() / 1e3), toleranceS = 300) {
      if (!header)
        return { ok: false, reason: "missing header" };
      const parts = Object.fromEntries(header.split(",").map((kv) => kv.trim().split("=", 2)));
      const t = Number(parts.t);
      if (!Number.isInteger(t) || !/^[0-9a-f]{64}$/.test(parts.v1 ?? ""))
        return { ok: false, reason: "malformed header" };
      if (Math.abs(now - t) > toleranceS)
        return { ok: false, reason: "timestamp outside the 5 minute window" };
      const exp = Buffer.from(node_crypto_1.default.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex"), "hex");
      const got = Buffer.from(parts.v1, "hex");
      return exp.length === got.length && node_crypto_1.default.timingSafeEqual(exp, got) ? { ok: true } : { ok: false, reason: "signature mismatch" };
    }
    function buildPayDelivery(secret, event, t) {
      const body = JSON.stringify({ ...event, created: new Date((t ?? Math.floor(Date.now() / 1e3)) * 1e3).toISOString() });
      return { body, headers: { "content-type": "application/json", "x-gullypay-event": event.type, "x-gullypay-event-id": event.id, "x-gullypay-signature": payPlainSignature(secret, body), "x-gullypay-timestamped-signature": payTimestampedSignature(secret, body, t), "x-gullypay-attempt": "1" } };
    }
    async function sendLocalWebhook(url, secret, type = "checkout.session.completed", f = fetch) {
      const u = new URL(url);
      if (!["localhost", "127.0.0.1", "[::1]"].includes(u.hostname))
        throw new Error("The webhook tester only posts to localhost.");
      const d = buildPayDelivery(secret, { id: node_crypto_1.default.randomUUID(), type, data: { object: { object: "checkout.session", id: "test_session", status: "completed", amount: 4999, currency: "USD", clientReferenceId: "order_test" } } });
      const r = await f(url, { method: "POST", headers: d.headers, body: d.body, redirect: "error" });
      return { status: r.status, text: (await r.text()).slice(0, 400) };
    }
    function startLocalReceiver(secret, onEvent, port = 0) {
      return new Promise((resolve) => {
        const srv = node_http_1.default.createServer((req, res) => {
          const chunks = [];
          req.on("data", (c) => chunks.push(c));
          req.on("end", () => {
            const body = Buffer.concat(chunks).toString("utf8");
            const v = verifyPayTimestamped(req.headers["x-gullypay-timestamped-signature"], body, secret);
            let type;
            try {
              type = JSON.parse(body).type;
            } catch {
            }
            onEvent({ ...v, type });
            res.statusCode = v.ok ? 200 : 400;
            res.end(v.ok ? "ok" : v.reason);
          });
        });
        srv.listen(port, "127.0.0.1", () => resolve({ port: srv.address().port, close: () => srv.close() }));
      });
    }
    function swoopPostbackSignature(secret, timestamp, nonce, rawBody) {
      return node_crypto_1.default.createHmac("sha256", secret).update(`${timestamp}.${nonce}.${rawBody}`).digest("hex");
    }
    function verifySwoopPostback(h, rawBody, secret, now = Math.floor(Date.now() / 1e3), seenNonces) {
      if (!h.signature || !h.timestamp || !h.nonce)
        return { ok: false, reason: "missing header" };
      const t = Number(h.timestamp);
      if (!Number.isFinite(t) || Math.abs(now - t) > 300)
        return { ok: false, reason: "timestamp outside 300 s" };
      if (seenNonces?.has(h.nonce))
        return { ok: false, reason: "nonce already used" };
      const exp = Buffer.from(swoopPostbackSignature(secret, h.timestamp, h.nonce, rawBody), "hex");
      let got;
      try {
        got = Buffer.from(h.signature, "hex");
      } catch {
        return { ok: false, reason: "bad signature" };
      }
      if (exp.length !== got.length || !node_crypto_1.default.timingSafeEqual(exp, got))
        return { ok: false, reason: "signature mismatch" };
      seenNonces?.add(h.nonce);
      return { ok: true };
    }
  }
});

// packages/checks/dist/src/engine.js
var require_engine = __commonJS({
  "packages/checks/dist/src/engine.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.summarize = exports2.DISCLAIMER = void 0;
    exports2.parseConfig = parseConfig;
    exports2.runChecks = runChecks2;
    exports2.renderMarkdown = renderMarkdown2;
    exports2.toSarif = toSarif2;
    var devtools_core_1 = require_src();
    var modules_1 = require_modules();
    var tools_1 = require_tools();
    var types_1 = require_types();
    var RULES = { core: modules_1.coreRules, swoop: modules_1.swoopRules, rpc: modules_1.rpcRules, pay: modules_1.payRules, id: modules_1.idRules, multisig: [tools_1.multisigRule], web: modules_1.webRules, secrets: modules_1.secretsRules };
    var SKIP_PATH = /(^|\/)(node_modules|dist|build|out|\.git|vendor|coverage|\.next)\//;
    var MAX_BYTES = 4e5;
    var TEXT = /\.(sol|ts|tsx|js|jsx|mjs|cjs|json|html|htm|vue|svelte|py|go|rs|kt|swift|cs|java|php|rb|toml|yml|yaml|env|md|mdx|liquid|njk|astro|txt)$/i;
    function parseConfig(text) {
      const off = { enabled: false, modules: [], ignore: [] };
      if (!text)
        return off;
      try {
        const j = JSON.parse(text);
        const mods2 = Array.isArray(j.modules) ? j.modules.filter((m) => types_1.MODULES.includes(String(m))) : [...types_1.MODULES];
        return { enabled: j.enabled === true, modules: mods2.length ? mods2 : [...types_1.MODULES], ignore: Array.isArray(j.ignore) ? j.ignore.filter((x) => typeof x === "string").slice(0, 50) : [] };
      } catch {
        return off;
      }
    }
    function ignored(path, ignore) {
      return ignore.some((g) => g.startsWith("*.") ? path.endsWith(g.slice(1)) : path === g || path.startsWith(g.endsWith("/") ? g : g + "/"));
    }
    function runChecks2(files2, opts = {}) {
      const mods2 = opts.modules ?? [...types_1.MODULES];
      const out = [];
      for (const f of files2) {
        if (SKIP_PATH.test(f.path) || !TEXT.test(f.path) || f.text.length > MAX_BYTES || ignored(f.path, opts.ignore ?? []))
          continue;
        for (const m of mods2)
          for (const rule of RULES[m])
            out.push(...rule(f));
      }
      const order = { "look-closely": 0, attention: 1, info: 2 };
      return dedupe(out).sort((a, b) => order[a.severity] - order[b.severity] || a.path.localeCompare(b.path) || a.line - b.line);
    }
    function dedupe(fs2) {
      const seen = /* @__PURE__ */ new Set();
      return fs2.filter((f) => {
        const k = `${f.rule}|${f.path}|${f.line}|${f.title}`;
        return seen.has(k) ? false : (seen.add(k), true);
      });
    }
    var LABEL = { "look-closely": "Look closely", attention: "Worth a check", info: "Note" };
    exports2.DISCLAIMER = "Information only. These checks read text; they do not run your code, are not an audit, and are not a verdict on your project.";
    function renderMarkdown2(findings2, opts = {}) {
      const max = opts.max ?? 30;
      const lines = [`### ${opts.title ?? "Gully checks"}`, ""];
      if (!findings2.length)
        lines.push(`No findings in the modules checked${opts.modules ? ` (${opts.modules.map((m) => types_1.MODULE_INFO[m].name).join(", ")})` : ""}. That does not mean there are none.`);
      for (const f of findings2.slice(0, max))
        lines.push(`- **${LABEL[f.severity]}** [${types_1.MODULE_INFO[f.module].name}] \`${f.path}${f.line ? ":" + f.line : ""}\`: ${f.title}. ${f.detail}`);
      if (findings2.length > max)
        lines.push(`- ...and ${findings2.length - max} more.`);
      lines.push("", `_${exports2.DISCLAIMER}_`);
      return (0, devtools_core_1.softenClaims)(lines.join("\n")).text;
    }
    function toSarif2(findings2, version = "0.1.1") {
      const rules = [...new Map(findings2.map((f) => [f.rule, f])).values()].map((f) => ({ id: f.rule, shortDescription: { text: f.title.slice(0, 120) }, helpUri: "https://github.com/gully-labs/gully-devtools/blob/master/docs/modules.md", properties: { module: f.module } }));
      return {
        $schema: "https://json.schemastore.org/sarif-2.1.0.json",
        version: "2.1.0",
        runs: [
          {
            tool: { driver: { name: "gully-check", version, informationUri: "https://github.com/gully-labs/gully-check", rules } },
            results: findings2.map((f) => ({
              ruleId: f.rule,
              level: f.severity === "info" ? "note" : "warning",
              message: { text: (0, devtools_core_1.softenClaims)(`${f.title}. ${f.detail}`).text },
              locations: [{ physicalLocation: { artifactLocation: { uri: f.path }, region: { startLine: Math.max(1, f.line) } } }]
            }))
          }
        ]
      };
    }
    var summarize2 = (fs2) => ({ total: fs2.length, lookClosely: fs2.filter((f) => f.severity === "look-closely").length, attention: fs2.filter((f) => f.severity === "attention").length, info: fs2.filter((f) => f.severity === "info").length });
    exports2.summarize = summarize2;
  }
});

// packages/checks/dist/src/snippets.js
var require_snippets = __commonJS({
  "packages/checks/dist/src/snippets.js"(exports2) {
    "use strict";
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.snippetsFor = exports2.SNIPPETS = void 0;
    var RPC = "https://rpc.railhaus.xyz/open/evm/";
    exports2.SNIPPETS = [
      { id: "core-manifest", module: "core", label: "Read the Gully Core manifest", language: "typescript", body: `export async function coreManifest() {
  const r = await fetch("https://gullycore.xyz/manifest.json");
  if (!r.ok) throw new Error("Could not load the Gully Core manifest");
  return r.json(); // chains, contract addresses and the fees block: use these, do not copy numbers into code
}
` },
      { id: "core-scaffold", module: "core", label: "Start a Gully Core app", language: "shell", body: "npx @gullycore/create-app my-gully-app\n" },
      { id: "core-hook", module: "core", label: "Start a Gully Core hook", language: "shell", body: "npx @gullycore/cli --help   # hook scaffolding: create-gully-core-hook is a bin of @gullycore/cli\n", note: "The hook scaffolder is the create-gully-core-hook bin that ships with @gullycore/cli." },
      { id: "core-simulate", module: "core", label: "Simulate before you send (viem)", language: "typescript", body: `// simulateContract throws on a revert, so the person sees a message instead of a failed paid transaction
const { request } = await publicClient.simulateContract({ address, abi, functionName, args, account });
const hash = await walletClient.writeContract(request);
` },
      { id: "swoop-tag-html", module: "swoop", label: "Swoop sponsor unit (HTML)", language: "html", body: `<!-- Copy the exact tag with its integrity hash from https://docs.swoopads.xyz/tag/ -->
<script src="https://swoopads.xyz/t/1.1.0.js" integrity="sha384-PASTE_HASH_FROM_DOCS" crossorigin="anonymous" async></script>
`, note: "Never on checkout, claim, swap, wallet or sign-in pages. Allow https://swoopads.xyz in script-src and frame-src." },
      { id: "swoop-csp", module: "swoop", label: "CSP additions for the Swoop unit", language: "text", body: "script-src ... https://swoopads.xyz; frame-src ... https://swoopads.xyz\n" },
      { id: "swoop-postback-node", module: "swoop", label: "Verify a Swoop postback (Node)", language: "typescript", body: `import crypto from "node:crypto";
// X-Gully-Signature = hex HMAC-SHA256(secret, \`\${timestamp}.\${nonce}.\${rawBody}\`); reject timestamps > 300 s away; never reuse a nonce
export function verifyPostback(h: Record<string, string>, rawBody: string, secret: string, seen: Set<string>) {
  const t = Number(h["x-gully-timestamp"]);
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > 300 || seen.has(h["x-gully-nonce"])) return false;
  const exp = crypto.createHmac("sha256", secret).update(\`\${t}.\${h["x-gully-nonce"]}.\${rawBody}\`).digest();
  const got = Buffer.from(h["x-gully-signature"] ?? "", "hex");
  if (exp.length !== got.length || !crypto.timingSafeEqual(exp, got)) return false;
  seen.add(h["x-gully-nonce"]);
  return true; // then dedupe on X-Gully-Event-Id and answer 2xx
}
` },
      { id: "rpc-viem", module: "rpc", label: "Railhaus with viem", language: "typescript", body: `import { createPublicClient, http } from "viem";
export const client = createPublicClient({ transport: http("${RPC}8453") }); // keyless; change 8453 (Base) to the chain you need
` },
      { id: "rpc-ethers", module: "rpc", label: "Railhaus with ethers", language: "typescript", body: `import { JsonRpcProvider } from "ethers";
export const provider = new JsonRpcProvider("${RPC}8453");
` },
      { id: "rpc-hardhat", module: "rpc", label: "Railhaus in hardhat.config", language: "typescript", body: `networks: {
  base: { url: "${RPC}8453", chainId: 8453, accounts: process.env.DEPLOYER_KEY ? [process.env.DEPLOYER_KEY] : [] },
},
`, note: "The key comes from the environment. Never paste it into the file." },
      { id: "rpc-foundry", module: "rpc", label: "Railhaus in foundry.toml", language: "toml", body: `[rpc_endpoints]
base = "${RPC}8453"

[etherscan]
# verify on Sourcify, no key needed:
# forge verify-contract <address> <Contract> --chain 8453 --verifier sourcify
` },
      { id: "chain-add", module: "rpc", label: "Add Morion Testnet to a wallet", language: "typescript", body: `await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{
  chainId: "0x" + (7878787).toString(16),
  chainName: "Morion Testnet",
  rpcUrls: ["${RPC}7878787"],
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
}] }); // testnet: no real value
`, note: "Test network. Facts and faucet: https://docs.morionhq.xyz" },
      { id: "oracle-read-viem", module: "rpc", label: "Read a Cairn price feed", language: "typescript", body: `import { parseAbi } from "viem";
const feedAbi = parseAbi(["function latestRoundData() view returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)", "function decimals() view returns (uint8)"]);
// Feed addresses (Kinetiq Elysium 99901): https://docs.cairnfeeds.xyz
// A read can revert when a feed is stale or paused: catch it and show no price, never an old one.
const [, answer, , updatedAt] = await client.readContract({ address: FEED_ADDRESS, abi: feedAbi, functionName: "latestRoundData" });
const decimals = await client.readContract({ address: FEED_ADDRESS, abi: feedAbi, functionName: "decimals" });
const usd = Number(answer) / 10 ** decimals;
`, note: "Check updatedAt against your own freshness limit." },
      { id: "rpc-sourcify", module: "rpc", label: "Verify a contract on Sourcify", language: "shell", body: "forge verify-contract <address> <Contract> --chain <chainId> --verifier sourcify\n" },
      { id: "devapi-etherscan", module: "rpc", label: "Railhaus API (Etherscan-compatible)", language: "typescript", body: `// api.railhaus.xyz answers Etherscan-style calls with your Railhaus key.
const r = await fetch(\`https://api.railhaus.xyz/api?module=account&action=balance&address=\${address}&apikey=\${process.env.RAILHAUS_KEY}\`);
// read Retry-After on 429; the key stays in the environment
`, note: "Parameters: https://docs.railhaus.xyz/api" },
      { id: "pay-webhook-express", module: "pay", label: "Tendra webhook handler (Express)", language: "typescript", body: `import express from "express";
import crypto from "node:crypto";
const app = express();
const seen = new Set<string>(); // use a database in production

app.post("/webhooks/tendra", express.raw({ type: "application/json" }), (req, res) => {
  const body = req.body.toString("utf8");
  const header = String(req.headers["x-gullypay-timestamped-signature"] ?? "");
  const parts = Object.fromEntries(header.split(",").map((kv) => kv.trim().split("=", 2)));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !/^[0-9a-f]{64}$/.test(parts.v1 ?? "") || Math.abs(Date.now() / 1000 - t) > 300) return res.status(400).end();
  const exp = crypto.createHmac("sha256", process.env.TENDRA_WEBHOOK_SECRET!).update(\`\${t}.\${body}\`).digest();
  const got = Buffer.from(parts.v1, "hex");
  if (exp.length !== got.length || !crypto.timingSafeEqual(exp, got)) return res.status(400).end();
  const event = JSON.parse(body);
  if (seen.has(event.id)) return res.status(200).end(); // retries carry the same id
  seen.add(event.id);
  if (event.type === "checkout.session.completed") {
    const s = event.data.object; // check s.status === "completed" and s.amount against your order
  }
  res.status(200).json({ received: true });
});
`, note: 'Format: https://docs.tendrahq.xyz/webhooks. X-GullyPay-Timestamped-Signature: t=<unix>,v1=<HMAC-SHA256 of "t.rawBody">, 5 minute tolerance.' },
      { id: "pay-webhook-python", module: "pay", label: "Tendra webhook handler (Flask)", language: "python", body: `import hmac, hashlib, json, os, time
from flask import Flask, request
app = Flask(__name__)

@app.post("/webhooks/tendra")
def hook():
    body = request.get_data()
    parts = dict(p.split("=", 1) for p in request.headers.get("x-gullypay-timestamped-signature", "").split(","))
    t = int(parts.get("t", "0") or 0)
    exp = hmac.new(os.environ["TENDRA_WEBHOOK_SECRET"].encode(), f"{t}.".encode() + body, hashlib.sha256).hexdigest()
    if abs(time.time() - t) > 300 or not hmac.compare_digest(exp, parts.get("v1", "")):
        return "", 400
    event = json.loads(body)
    # dedupe on event["id"], then handle event["type"]
    return {"received": True}
` },
      { id: "id-chip", module: "id", label: "Oriden sign-in chip (SDK 1.15.0)", language: "html", body: `<script src="https://oriden.xyz/sdk/v1.15.0.js" integrity="sha384-FROM_THE_SDK_MANIFEST" crossorigin="anonymous"></script>
<div id="signin"></div>
<script>const oriden = Oriden.init({ clientId: "YOUR_CLIENT_ID", callbackUri: "/oriden/callback.html" }); oriden.renderSignIn(document.getElementById("signin"), { style: "chip" });</script>
`, note: "Take the integrity value from https://oriden.xyz/sdk/manifest.json at build time. Styles: chip, promise, pill. The callback page: https://docs.oriden.xyz/sdk" },
      { id: "id-open", module: "id", label: "Oriden shared sign-in modal", language: "typescript", body: `// returns after the person signs in; exact redirect URIs only, https except localhost
Oriden.openSignIn({});
` },
      { id: "kre8-oembed", module: "kre8", label: "kre8 embed (iframe)", language: "html", body: `<!-- Use the embed code from the Share menu of the work on kre8; oEmbed discovery is on the work's page. -->
<iframe src="https://app.kre8.fun/embed/track/TRACK_ID" width="100%" height="152" style="border:0" loading="lazy" allow="autoplay" title="kre8 player"></iframe>
`, note: "Placeholder id: copy the real embed code from the work's Share menu. https://docs.kre8.fun/embeds/" },
      { id: "multisig-batch", module: "multisig", label: "Transaction Builder batch skeleton", language: "json", body: `{
  "version": "1.0",
  "chainId": "4663",
  "createdAt": 0,
  "meta": { "name": "Describe what this batch does" },
  "transactions": [
    { "to": "0x0000000000000000000000000000000000000000", "value": "0", "data": "0x" }
  ]
}
`, note: "Replace the placeholder to address; check with `gully check` before importing in Morion Safe." }
    ];
    var snippetsFor = (module3) => exports2.SNIPPETS.filter((s) => !module3 || s.module === module3);
    exports2.snippetsFor = snippetsFor;
  }
});

// packages/checks/dist/src/files.js
var require_files = __commonJS({
  "packages/checks/dist/src/files.js"(exports2) {
    "use strict";
    var __importDefault = exports2 && exports2.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.collectFiles = collectFiles2;
    var node_fs_1 = __importDefault(require("node:fs"));
    var node_path_1 = __importDefault(require("node:path"));
    var SKIP_DIR = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "build", "out", "target", "vendor", "coverage", ".next", "lib"]);
    function collectFiles2(root2, opts = {}) {
      const maxFiles = opts.maxFiles ?? 3e3;
      const maxBytes = opts.maxBytes ?? 4e5;
      const out = [];
      const base = node_path_1.default.resolve(root2);
      const walk = (dir) => {
        if (out.length >= maxFiles)
          return;
        let ents;
        try {
          ents = node_fs_1.default.readdirSync(dir, { withFileTypes: true });
        } catch {
          return;
        }
        for (const e of ents) {
          if (out.length >= maxFiles)
            return;
          const p = node_path_1.default.join(dir, e.name);
          if (e.isSymbolicLink())
            continue;
          if (e.isDirectory()) {
            if (!SKIP_DIR.has(e.name))
              walk(p);
          } else if (e.isFile()) {
            try {
              if (node_fs_1.default.statSync(p).size > maxBytes)
                continue;
              out.push({ path: node_path_1.default.relative(base, p).split(node_path_1.default.sep).join("/"), text: node_fs_1.default.readFileSync(p, "utf8") });
            } catch {
            }
          }
        }
      };
      if (node_fs_1.default.statSync(base).isFile())
        return [{ path: node_path_1.default.basename(base), text: node_fs_1.default.readFileSync(base, "utf8") }];
      walk(base);
      return out;
    }
  }
});

// packages/checks/dist/src/index.js
var require_src2 = __commonJS({
  "packages/checks/dist/src/index.js"(exports2) {
    "use strict";
    var __createBinding = exports2 && exports2.__createBinding || (Object.create ? (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      var desc = Object.getOwnPropertyDescriptor(m, k);
      if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
        desc = { enumerable: true, get: function() {
          return m[k];
        } };
      }
      Object.defineProperty(o, k2, desc);
    }) : (function(o, m, k, k2) {
      if (k2 === void 0) k2 = k;
      o[k2] = m[k];
    }));
    var __exportStar = exports2 && exports2.__exportStar || function(m, exports3) {
      for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports3, p)) __createBinding(exports3, m, p);
    };
    Object.defineProperty(exports2, "__esModule", { value: true });
    exports2.HOOK_FLAG_BIT = void 0;
    __exportStar(require_types(), exports2);
    __exportStar(require_engine(), exports2);
    __exportStar(require_tools(), exports2);
    __exportStar(require_snippets(), exports2);
    var modules_1 = require_modules();
    Object.defineProperty(exports2, "HOOK_FLAG_BIT", { enumerable: true, get: function() {
      return modules_1.HOOK_FLAG_BIT;
    } });
    __exportStar(require_files(), exports2);
  }
});

// action/src.mjs
var import_node_fs = __toESM(require("node:fs"), 1);
var import_src = __toESM(require_src2(), 1);
var mods = (process.env.GULLY_MODULES || "").split(",").map((s) => s.trim()).filter(Boolean);
var bad = mods.filter((m) => !import_src.MODULES.includes(m));
if (bad.length) {
  console.error(`Unknown module(s): ${bad.join(", ")}. Known: ${import_src.MODULES.join(", ")}`);
  process.exit(2);
}
var root = process.env.GULLY_PATH || ".";
var files = (0, import_src.collectFiles)(root);
var findings = (0, import_src.runChecks)(files, { modules: mods.length ? mods : void 0 });
var sum = (0, import_src.summarize)(findings);
import_node_fs.default.writeFileSync(process.env.GULLY_SARIF || "gully-check.sarif", JSON.stringify((0, import_src.toSarif)(findings), null, 2));
var md = (0, import_src.renderMarkdown)(findings, { title: "Gully check", modules: mods.length ? mods : void 0 });
if (process.env.GITHUB_STEP_SUMMARY) import_node_fs.default.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
if (process.env.GITHUB_OUTPUT) import_node_fs.default.appendFileSync(process.env.GITHUB_OUTPUT, `total=${sum.total}
`);
console.log(`gully-check: ${sum.total} finding(s) (${sum.lookClosely} look closely, ${sum.attention} worth a check, ${sum.info} notes) in ${files.length} files`);
for (const f of findings.slice(0, 50)) console.log(`${f.severity === "info" ? "::notice" : "::warning"} file=${f.path},line=${Math.max(1, f.line)}::${f.title}`);
var failOn = process.env.GULLY_FAIL_ON || "never";
process.exit(failOn === "look-closely" && sum.lookClosely > 0 || failOn === "attention" && sum.lookClosely + sum.attention > 0 ? 1 : 0);
/*! Bundled license information:

@noble/hashes/utils.js:
  (*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) *)
*/
