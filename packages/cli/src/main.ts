import { spawn } from "node:child_process";
import fs from "node:fs";
import { MODULES, MODULE_INFO, collectFiles, runChecks, renderMarkdown, toSarif, summarize, checkAirdropCsv, validateSafeBatch, sendLocalWebhook, snippetsFor, type ModuleId } from "@gullylabs/devtools-checks";
import { VERSION, ask, AskError, defaultClient, explain, getBalance, formatCredits, CreditsError, startDeviceLogin, pollDeviceLogin, AuthError, FileTokenStore, currentToken, detect, ToolError, unwrap, INFO_ONLY_LINE, type ToolClient, type TokenStore, type Tokens, DEFAULT_CHAIN } from "@gullylabs/devtools-core";

export interface IO {
  out(s: string): void;
  err(s: string): void;
  /** Spawn an external command (used by `gully init`). Injectable for tests. */
  run(cmd: string, args: string[]): Promise<number>;
  readStdin(): Promise<string>;
  isTTY: boolean;
}
export interface Deps {
  client?: ToolClient;
  store?: TokenStore;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export const BANNER = "  Gully Labs  |  gully " + VERSION;

export const HELP = `gully ${VERSION}: Gully for developers

Usage: gully <group> <command> [options]      (zero install: npx @gullylabs/cli)

  ai ask <question...>      Ask Zayden, the Gully AI assistant (docs, contracts, Gully Core)
  ai explain <tx|address|-> Explain a transaction, contract address, ABI or Solidity (- reads stdin)
  ai credits                Show your Gully credits
  core <args...>            Gully Core: runs @gullylabs/core-cli (swap, pool, liquidity, fees, chain)
                            planned in core-cli: launch, locks, airdrop, verify, hook scaffolding
  chain                     Chains Gully serves
  token <address>           Token facts: price, market cap in USD, liquidity, holders
  docs <query...>           Search the Gully docs
  id login | logout         Sign in with Gully ID (device code, no password in the terminal)
  mcp                       Start the Gully MCP server (stdio) for Claude, Cursor, VS Code
  init [dir]                Start a Gully Core app (@gullylabs/create-core-app)
  doctor                    Check your setup (network, sign-in, tools). No data is sent anywhere else
  completion <shell>        Print completions: bash, zsh, fish, pwsh
  check [path]              Offline product checks (--modules core,swoop,rpc,pay,id,multisig,web,secrets, --sarif file, --json)
  snippet [module]          Integration snippets (core, swoop, rpc, pay, id, kre8, multisig)
  airdrop check <file.csv>  Validate an airdrop list (address,amount; up to 500 holders)
  multisig check <file>     Validate a Transaction Builder batch for Gully chains
  pay test-webhook <url> --secret <throwaway>   Send a signed sample event to YOUR localhost handler
  swoop                     Planned, not built yet

Older flat forms still work: gully ask, gully explain, gully credits, gully login, gully logout.
Telemetry is off. Nothing is collected.

Options:
  --json        Print machine-readable JSON
  --chain <id>  Chain id (default ${DEFAULT_CHAIN}, Gully Chain Testnet)
  --ai          With explain: add a plain-words answer from Gully AI (sends the facts, not your files)
  --offline     Use built-in sample data, no network (tests and demos)
  --dry-run     With init: print the command instead of running it
  -h, --help    Show this help
  -v, --version Show the version

${INFO_ONLY_LINE}`;

interface Parsed {
  cmd: string | undefined;
  rest: string[];
  flags: Record<string, string | boolean>;
}
export function parseArgs(argv: string[]): Parsed {
  const flags: Record<string, string | boolean> = {};
  const rest: string[] = [];
  const valued = new Set(["chain", "modules", "sarif", "secret", "decimals", "event", "fail-on"]);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "-h") flags.help = true;
    else if (a === "-v") flags.version = true;
    else if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=", 2);
      if (v !== undefined) flags[k!] = v;
      else if (valued.has(k!) && argv[i + 1] !== undefined) flags[k!] = argv[++i]!;
      else flags[k!] = true;
    } else rest.push(a);
  }
  return { cmd: rest.shift(), rest, flags };
}

const j = (o: unknown) => JSON.stringify(o, null, 2);

export async function run(argv: string[], io: IO, deps: Deps = {}): Promise<number> {
  const norm = normalize(argv);
  if (norm.passthrough) return await io.run(process.platform === "win32" ? "npx.cmd" : "npx", norm.passthrough);
  const { cmd, rest, flags } = parseArgs(norm.argv);
  const json = flags.json === true;
  if (flags.version) return io.out(VERSION), 0;
  if (flags.help || !cmd || cmd === "help") return io.out(HELP), cmd || flags.help ? 0 : 2;
  const chainId = flags.chain ? Number(flags.chain) : DEFAULT_CHAIN;
  if (!Number.isInteger(chainId) || chainId <= 0) return io.err("--chain must be a chain id number, for example 485590."), 2;
  const store = deps.store ?? new FileTokenStore();
  const client = deps.client ?? (await defaultClient({ offline: flags.offline === true, fetchImpl: deps.fetchImpl }));
  const askOpts = async () => ({ token: await currentToken(store), fetchImpl: deps.fetchImpl });

  try {
    switch (cmd) {
      case "ask": {
        const q = rest.join(" ").trim() || (await io.readStdin()).trim();
        if (!q) return io.err("Usage: gully ask <question>"), 2;
        const r = await ask({ question: q }, await askOpts());
        if (json) io.out(j(r));
        else {
          io.out(r.answer);
          if (r.citations.length) io.out("\nSources:\n" + r.citations.map((c) => `  [${c.n}] ${c.title} ${c.url}`).join("\n"));
          io.out(`\n${r.footer}`);
        }
        return 0;
      }
      case "explain": {
        const input = rest[0] === "-" ? await io.readStdin() : rest.join(" ");
        if (!input.trim()) return io.err("Usage: gully explain <tx hash | address | -> (use - for stdin)"), 2;
        const r = await explain(input, client, { chainId, useAi: flags.ai === true, askOptions: await askOpts() });
        if (json) io.out(j(r));
        else {
          io.out(r.facts.title);
          for (const l of r.facts.lines) io.out(l);
          if (r.ai) io.out("\n" + r.ai.answer);
          if (r.aiError) io.out(`\n(Gully AI explanation not added: ${r.aiError})`);
          for (const n of r.facts.notes) io.out(`note: ${n}`);
          io.out(`\n${INFO_ONLY_LINE}`);
        }
        return 0;
      }
      case "token": {
        const a = rest[0];
        if (!a || detect(a).kind !== "address") return io.err("Usage: gully token <0x address>"), 2;
        const data: any = unwrap(await client.call("get_token", { chainId, address: a }));
        if (json) io.out(j(data));
        else {
          io.out(`${data.name ?? "?"} (${data.symbol ?? "?"})  ${data.address ?? a}`);
          io.out(`  price ${data.price ?? "unpriced"}   ${data.marketCap ?? ""}   liquidity ${data.liquidity ?? "?"}${data.thin ? "  [Thin]" : ""}   holders ${data.holders ?? "?"}`);
          io.out("Thin means low liquidity: prices can move a lot on small trades.");
        }
        return 0;
      }
      case "chain": {
        const data: any = unwrap(await client.call("chain_info", {}));
        if (json) io.out(j(data));
        else for (const c of data.chains ?? []) io.out(`${String(c.chainId).padEnd(8)} ${c.name}${c.kind === "testnet" || c.testnet ? "  (testnet)" : ""}`);
        return 0;
      }
      case "docs": {
        const q = rest.join(" ").trim();
        if (!q) return io.err("Usage: gully docs <query>"), 2;
        const data: any = unwrap(await client.call("search_docs", { query: q }));
        if (json) io.out(j(data));
        else for (const r of data.results ?? []) io.out(`${r.title}\n  ${r.url}\n  ${r.description ?? r.snippet ?? ""}`);
        return 0;
      }
      case "check": {
        const mods = typeof flags.modules === "string" ? (flags.modules as string).split(",").map((x) => x.trim()).filter(Boolean) : [];
        const bad = mods.filter((m) => !(MODULES as readonly string[]).includes(m));
        if (bad.length) return io.err(`Unknown module(s): ${bad.join(", ")}. Known: ${MODULES.join(", ")}`), 2;
        const target = rest[0] ?? ".";
        if (!fs.existsSync(target)) return io.err(`No such path: ${target}`), 2;
        const files = collectFiles(target);
        const findings = runChecks(files, { modules: mods.length ? (mods as ModuleId[]) : undefined });
        if (typeof flags.sarif === "string") fs.writeFileSync(flags.sarif as string, JSON.stringify(toSarif(findings), null, 2));
        if (json) io.out(j({ summary: summarize(findings), findings }));
        else io.out(renderMarkdown(findings, { title: `gully check: ${files.length} files`, modules: mods.length ? (mods as ModuleId[]) : undefined }));
        const fail = flags["fail-on"];
        const s2 = summarize(findings);
        return (fail === "look-closely" && s2.lookClosely > 0) || (fail === "attention" && s2.lookClosely + s2.attention > 0) ? 1 : 0;
      }
      case "modules":
        for (const m of MODULES) io.out(`${MODULE_INFO[m].name.padEnd(22)} does: ${MODULE_INFO[m].does}
${"".padEnd(22)} never: ${MODULE_INFO[m].never}`);
        return 0;
      case "snippet": {
        const list = snippetsFor(rest[0]);
        if (!list.length) return io.err("Modules: core, swoop, rpc, pay, id, kre8, multisig"), 2;
        for (const x of list) io.out(`# ${x.label} [${x.module}]${x.note ? "  (" + x.note + ")" : ""}
${x.body}`);
        return 0;
      }
      case "airdrop": {
        if (rest[0] !== "check" || !rest[1]) return io.err("Usage: gully airdrop check <file.csv> [--decimals 18]"), 2;
        const r = checkAirdropCsv(fs.readFileSync(rest[1], "utf8"), { decimals: flags.decimals ? Number(flags.decimals) : 18 });
        if (json) io.out(j({ ...r, totalBaseUnits: r.totalBaseUnits.toString() }));
        else {
          io.out(`${r.recipients} recipients (${r.uniqueRecipients} unique), total ${r.totalBaseUnits} base units`);
          for (const i of r.issues.slice(0, 50)) io.out(`  line ${i.line}: ${i.message}`);
          io.out(r.ok ? "List looks well formed. Simulate the drop before you fund it." : "Fix the lines above first.");
        }
        return r.ok ? 0 : 1;
      }
      case "multisig": {
        if (rest[0] !== "check" || !rest[1]) return io.err("Usage: gully multisig check <batch.json>"), 2;
        const r = validateSafeBatch(fs.readFileSync(rest[1], "utf8"));
        if (json) io.out(j(r));
        else {
          io.out(`${r.txCount} transaction(s)`);
          for (const i of r.issues) io.out(`  [${i.severity}] ${i.where}: ${i.message}`);
          io.out(r.ok ? "No blocking problems found in the file. Signers still review every call." : "Fix the lines above first.");
        }
        return r.ok ? 0 : 1;
      }
      case "doctor": {
        const checks: [string, boolean, string][] = [];
        checks.push(["Node 20 or newer", Number(process.versions.node.split(".")[0]) >= 20, process.versions.node]);
        const t = await currentToken(store);
        checks.push(["Signed in with Gully ID", !!t, t ? "yes" : "no: run gully id login"]);
        const env = await client.call("chain_info", {});
        checks.push(["Tool layer (" + client.kind + ")", env.ok, env.ok ? "answers" : env.error?.message ?? "no answer"]);
        if (json) io.out(j({ checks: checks.map(([name, ok, detail]) => ({ name, ok, detail })), telemetry: "off" }));
        else {
          for (const [n, ok, d] of checks) io.out(`${ok ? "OK     " : "CHECK  "}${n}: ${d}`);
          io.out("Telemetry: off. Tokens are stored in the OS keychain when the tool runs in an editor or the desktop app; the terminal uses a private file (~/.gully, owner-only).");
        }
        return checks.every((c) => c[1]) ? 0 : 1;
      }
      case "mcp":
        return await io.run(process.platform === "win32" ? "npx.cmd" : "npx", ["-y", "@gullylabs/mcp"]);
      case "completion": {
        const sh = rest[0];
        const c = completion(sh ?? "");
        if (!c) return io.err("Usage: gully completion <bash|zsh|fish|pwsh>"), 2;
        io.out(c);
        return 0;
      }
      case "pay": {
        if (rest[0] !== "test-webhook" || !rest[1] || typeof flags.secret !== "string") return io.err("Usage: gully pay test-webhook <http://localhost:PORT/path> --secret <a throwaway secret you set in your handler>"), 2;
        const r = await sendLocalWebhook(rest[1], flags.secret as string, typeof flags.event === "string" ? (flags.event as string) : undefined, deps.fetchImpl);
        io.out(`Your handler answered ${r.status}. ${r.status >= 200 && r.status < 300 ? "It accepted the signed sample." : "It refused the signed sample: check the signature code."}`);
        return r.status >= 200 && r.status < 300 ? 0 : 1;
      }
      case "swoop":
        io.err(`gully ${cmd} is planned and not built yet.`);
        return 2;
      case "init": {
        const dir = rest[0] ?? "my-gully-app";
        if (!/^[\w.@/-]+$/.test(dir) || dir.startsWith("-") || dir.includes("..")) return io.err("Pick a simple folder name, for example my-gully-app."), 2;
        const args = ["@gullylabs/create-core-app", dir];
        if (flags["dry-run"]) return io.out(`npx ${args.join(" ")}`), 0;
        return await io.run(process.platform === "win32" ? "npx.cmd" : "npx", args);
      }
      case "login": {
        const start = await startDeviceLogin(undefined, deps.fetchImpl);
        io.out(`Open ${start.verificationUriComplete ?? start.verificationUri}\nand check that the code is ${start.userCode}`);
        const tokens: Tokens = await pollDeviceLogin(start, undefined, deps.fetchImpl, deps.sleep);
        await store.save(tokens);
        io.out("Signed in with Gully ID.");
        return 0;
      }
      case "logout":
        await store.clear();
        io.out("Signed out. The saved token was removed from this computer.");
        return 0;
      case "credits": {
        const b = await getBalance(await currentToken(store), deps.fetchImpl);
        io.out(json ? j(b) : formatCredits(b));
        return 0;
      }
      default:
        io.err(`Unknown command "${cmd}". Run: gully --help`);
        return 2;
    }
  } catch (e) {
    if (e instanceof AskError || e instanceof CreditsError || e instanceof AuthError || e instanceof ToolError) {
      const hint = (e as { hint?: string }).hint;
      if (json) io.out(j({ ok: false, error: { code: (e as any).code, message: e.message, hint } }));
      else io.err(`${e.message}${hint ? "\n" + hint : ""}`);
      return (e as any).code === "signed_out" ? 3 : 1;
    }
    io.err("Something went wrong: " + String((e as Error).message).slice(0, 200));
    return 1;
  }
}

export const realIO: IO = {
  out: (s) => void process.stdout.write(s + "\n"),
  err: (s) => void process.stderr.write(s + "\n"),
  run: (cmd, args) => new Promise((res) => spawn(cmd, args, { stdio: "inherit", shell: false }).on("close", (c) => res(c ?? 1)).on("error", () => res(1))),
  readStdin: async () => {
    if (process.stdin.isTTY) return "";
    let s = "";
    for await (const c of process.stdin) s += c;
    return s;
  },
  isTTY: !!process.stdout.isTTY,
};

const GROUPS = ["ai", "core", "chain", "token", "docs", "id", "mcp", "init", "doctor", "completion", "pay", "swoop", "check", "modules", "snippet", "airdrop", "multisig"];
const AI_SUB: Record<string, string> = { ask: "ask", explain: "explain", credits: "credits" };

/** Map the grouped command line onto the flat handlers; `core` passes straight through to core-cli. */
export function normalize(argv: string[]): { argv: string[]; passthrough?: string[] } {
  const [g, sub, ...rest] = argv;
  if (g === "core") {
    const args = argv.slice(1);
    return { argv, passthrough: ["@gullylabs/core-cli", ...args] };
  }
  if (g === "ai" && sub && AI_SUB[sub]) return { argv: [AI_SUB[sub]!, ...rest] };
  if (g === "ai" && sub === "chat") return { argv: ["ask", ...rest] };
  if (g === "id" && (sub === "login" || sub === "logout")) return { argv: [sub, ...rest] };
  return { argv };
}

export function completion(shell: string): string | null {
  const words = [...GROUPS, "ask", "explain", "credits", "login", "logout"].join(" ");
  switch (shell) {
    case "bash":
      return `_gully() { COMPREPLY=( $(compgen -W "${words} --json --chain --offline --help" -- "\${COMP_WORDS[COMP_CWORD]}") ); }
complete -F _gully gully`;
    case "zsh":
      return `#compdef gully
_arguments '1: :(${words})' '*:: :_files'`;
    case "fish":
      return `complete -c gully -f -a "${words}"`;
    case "pwsh":
      return `Register-ArgumentCompleter -Native -CommandName gully -ScriptBlock { param($w) '${words.split(" ").join("','")}' | Where-Object { $_ -like "$w*" } | ForEach-Object { [System.Management.Automation.CompletionResult]::new($_) } }`;
    default:
      return null;
  }
}
