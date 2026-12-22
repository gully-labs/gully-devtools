import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { MODULES, MODULE_INFO, collectFiles, runChecks, renderMarkdown, toSarif, summarize, checkAirdropCsv, validateSafeBatch, sendLocalWebhook, snippetsFor, type ModuleId } from "@gullylabs/devtools-checks";
import { VERSION, ask, AskError, ApiError, createClient, explain, tokenLines, startDeviceLogin, pollDeviceLogin, AuthError, FileTokenStore, currentToken, detect, INFO_ONLY_LINE, type ZaydenClient, type TokenStore, type Tokens, DEFAULT_CHAIN } from "@gullylabs/devtools-core";

export interface IO {
  out(s: string): void;
  err(s: string): void;
  /** Spawn an external command (used by `gully init`). Injectable for tests. */
  run(cmd: string, args: string[]): Promise<number>;
  readStdin(): Promise<string>;
  isTTY: boolean;
}
export interface Deps {
  client?: ZaydenClient;
  store?: TokenStore;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export const HELP = `gully ${VERSION}: Zayden and the Gully Labs developer tools in your terminal

Usage: gully <group> <command> [options]

Zayden (reads only, never signs or sends a transaction)
  ai ask <question...>      Ask Zayden. Answers come with their sources
  ai explain <item|->       Explain a transaction, address, token, call data, ABI or Solidity (- reads stdin)
  token <address>           Token facts: price in USD, owner, sell test, what was not checked
  chain                     Chains Zayden reads, with their latest block
  docs <query...>           Find the matching doc sections
  mcp                       Start the Zayden MCP server (@askzayden/mcp) for Claude, Cursor, VS Code

Build
  core <args...>            Gully Core: runs @gullycore/cli (swaps, pools, liquidity, launches, locks, fees)
  init [dir]                Start a Gully Core app (@gullycore/create-app)
  snippet [module]          Integration snippets (core, swoop, rpc, pay, id, kre8, multisig)

Check on this computer (nothing is sent)
  check [path]              Product checks (--modules core,swoop,rpc,pay,id,multisig,web,secrets, --sarif file)
  modules                   What each module does and never does
  airdrop check <file.csv>  Validate an airdrop list (address,amount; up to 500 holders)
  multisig check <file>     Validate a Transaction Builder batch for Morion Safe
  pay test-webhook <url> --secret <throwaway>   Send a signed Tendra sample event to YOUR localhost handler

  doctor                    Check your setup
  completion <shell>        Print completions: bash, zsh, fish, pwsh

Short forms work too: gully ask, gully explain.
Telemetry is off. Nothing is collected.

Options:
  --json        Print machine-readable JSON
  --chain <id>  Chain id (default ${DEFAULT_CHAIN}, Base). A transaction is looked up on every chain when left out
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
  if (norm.passthrough) return await io.run("npx", norm.passthrough);
  const { cmd, rest, flags } = parseArgs(norm.argv);
  const json = flags.json === true;
  if (flags.version) return io.out(VERSION), 0;
  if (flags.help || !cmd || cmd === "help") return io.out(HELP), cmd || flags.help ? 0 : 2;
  const chainId = flags.chain ? Number(flags.chain) : DEFAULT_CHAIN;
  if (!Number.isInteger(chainId) || chainId <= 0) return io.err("--chain must be a chain id number, for example 8453 (Base)."), 2;
  const store = deps.store ?? new FileTokenStore();
  const client = deps.client ?? createClient({ offline: flags.offline === true, fetchImpl: deps.fetchImpl });
  const askOpts = async () => ({ token: await currentToken(store), fetchImpl: deps.fetchImpl });

  try {
    switch (cmd) {
      case "ask": {
        const q = rest.join(" ").trim() || (await io.readStdin()).trim();
        if (!q) return io.err("Usage: gully ask <question>"), 2;
        if (flags.offline === true) return io.err("Ask needs the network. There is no sample answer for it."), 2;
        const r = await ask({ question: q }, await askOpts());
        if (json) io.out(j(r));
        else {
          if (r.note) io.out(r.note + "\n");
          io.out(r.answer);
          if (r.citations.length) io.out("\nSources:\n" + r.citations.map((c) => `  [${c.n}] ${c.title} ${c.url}`).join("\n"));
          io.out(`\n${r.footer}`);
        }
        return 0;
      }
      case "explain": {
        const input = rest[0] === "-" ? await io.readStdin() : rest.join(" ");
        if (!input.trim()) return io.err("Usage: gully explain <tx hash | address | call data | -> (use - for stdin)"), 2;
        const r = await explain(input, client, { chainId: flags.chain ? chainId : undefined });
        if (r.kind === "text") return io.err(r.lines[0]!), 2;
        if (json) io.out(j(r));
        else {
          if (r.source === "sample") io.out("Sample data, not a live read.\n");
          io.out(r.title);
          for (const l of r.lines) io.out(l);
          if (r.data) io.out(`\n${r.data.levelText}`);
          for (const n of r.notes) io.out(n);
          io.out(`\n${INFO_ONLY_LINE}`);
        }
        return 0;
      }
      case "token": {
        const a = rest[0];
        if (!a || detect(a).kind !== "address") return io.err("Usage: gully token <0x address>"), 2;
        const data = await client.token(chainId, a);
        if (json) io.out(j(data));
        else {
          if (client.kind === "sample") io.out("Sample data, not a live read.\n");
          for (const l of tokenLines(data)) io.out(l);
          if (data.links?.page) io.out(data.links.page);
          io.out(`\n${INFO_ONLY_LINE}`);
        }
        return 0;
      }
      case "chain": {
        const list = (await client.chains()).filter((c) => c.served);
        if (json) io.out(j(list));
        else for (const c of list) io.out(`${String(c.id).padEnd(8)} ${(c.name + (c.testnet && !/testnet/i.test(c.name) ? " (testnet)" : "")).padEnd(18)} ${c.head ? `block ${c.head.number}, ${c.head.ageSec} s ago` : "latest block not read"}`);
        return 0;
      }
      case "docs": {
        const q = rest.join(" ").trim();
        if (!q) return io.err("Usage: gully docs <query>"), 2;
        if (flags.offline === true) return io.err("Docs search needs the network."), 2;
        const r = await ask({ question: q, docsOnly: true }, await askOpts());
        if (json) io.out(j({ mode: r.mode, results: r.citations }));
        else if (!r.citations.length) io.out("The docs do not cover this.");
        else for (const c of r.citations) io.out(`${c.title}\n  ${c.url}`);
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
        let up = false;
        let detail = "no answer";
        try {
          const st = await client.status();
          up = st.state === "up" || st.state === "sample";
          detail = st.state;
        } catch (e) {
          detail = (e as Error).message;
        }
        checks.push(["Zayden API", up, detail]);
        let chains = "";
        try {
          const list = await client.chains();
          chains = `${list.filter((c) => c.served && c.head).length} of ${list.length} chains read`;
        } catch (e) {
          chains = (e as Error).message;
        }
        checks.push(["Chains", client.kind === "sample" || /^[1-9]\d* of/.test(chains), chains]);
        if (json) io.out(j({ checks: checks.map(([name, ok, detail]) => ({ name, ok, detail })), telemetry: "off" }));
        else {
          for (const [n, ok, d] of checks) io.out(`${ok ? "OK     " : "CHECK  "}${n}: ${d}`);
          io.out("Telemetry: off.");
        }
        return checks.every((c) => c[1]) ? 0 : 1;
      }
      case "mcp":
        return await io.run("npx", ["-y", "@askzayden/mcp"]);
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
      case "init": {
        const dir = rest[0] ?? "my-gully-app";
        if (!/^[\w.@/-]+$/.test(dir) || dir.startsWith("-") || dir.includes("..")) return io.err("Pick a simple folder name, for example my-gully-app."), 2;
        const args = ["-y", "@gullycore/create-app", dir];
        if (flags["dry-run"]) return io.out(`npx ${args.join(" ")}`), 0;
        return await io.run("npx", args);
      }
      case "login": {
        const start = await startDeviceLogin(undefined, deps.fetchImpl);
        io.out(`Open ${start.verificationUriComplete ?? start.verificationUri}\nand check that the code is ${start.userCode}`);
        const tokens: Tokens = await pollDeviceLogin(start, undefined, deps.fetchImpl, deps.sleep);
        await store.save(tokens);
        io.out("Signed in with Oriden.");
        return 0;
      }
      case "logout":
        await store.clear();
        io.out("Signed out. The saved token was removed from this computer.");
        return 0;
      default:
        io.err(`Unknown command "${cmd}". Run: gully --help`);
        return 2;
    }
  } catch (e) {
    if (e instanceof AskError || e instanceof ApiError || e instanceof AuthError) {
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
  run: (cmd, args) => {
    const [file, all] = resolveNpx(cmd, args);
    return new Promise((res) =>
      spawn(file, all, { stdio: "inherit", shell: false })
        .on("close", (c) => res(c ?? 1))
        .on("error", () => (process.stderr.write(`Could not start ${cmd}. Run it yourself: ${cmd} ${args.join(" ")}\n`), res(1))),
    );
  },
  readStdin: async () => {
    if (process.stdin.isTTY) return "";
    let s = "";
    for await (const c of process.stdin) s += c;
    return s;
  },
  isTTY: !!process.stdout.isTTY,
};

/** Node refuses to spawn npx.cmd without a shell on Windows, so npx is started through the npm that ships with Node. */
export function resolveNpx(cmd: string, args: string[], platform: string = process.platform, nodeDir = path.dirname(process.execPath)): [string, string[]] {
  if (cmd !== "npx" || platform !== "win32") return [cmd, args];
  return [process.execPath, [path.join(nodeDir, "node_modules", "npm", "bin", "npx-cli.js"), ...args]];
}

const GROUPS = ["ai", "core", "chain", "token", "docs", "mcp", "init", "doctor", "completion", "pay", "check", "modules", "snippet", "airdrop", "multisig"];
const AI_SUB: Record<string, string> = { ask: "ask", explain: "explain" };

/** Map the grouped command line onto the flat handlers; `core` passes straight through to @gullycore/cli. */
export function normalize(argv: string[]): { argv: string[]; passthrough?: string[] } {
  const [g, sub, ...rest] = argv;
  if (g === "core") {
    const args = argv.slice(1);
    return { argv, passthrough: ["-y", "@gullycore/cli", ...args] };
  }
  if (g === "ai" && sub && AI_SUB[sub]) return { argv: [AI_SUB[sub]!, ...rest] };
  if (g === "ai" && sub === "chat") return { argv: ["ask", ...rest] };
  if (g === "id" && (sub === "login" || sub === "logout")) return { argv: [sub, ...rest] };
  return { argv };
}

export function completion(shell: string): string | null {
  const words = [...GROUPS, "ask", "explain"].join(" ");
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
