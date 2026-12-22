import { softenClaims } from "@gullylabs/devtools-core";
import { coreRules, idRules, payRules, rpcRules, secretsRules, swoopRules, webRules } from "./modules";
import { multisigRule } from "./tools";
import { MODULES, MODULE_INFO, type Finding, type ModuleId, type ReviewConfig, type Rule, type Severity, type SourceFile } from "./types";

const RULES: Record<ModuleId, Rule[]> = { core: coreRules, swoop: swoopRules, rpc: rpcRules, pay: payRules, id: idRules, multisig: [multisigRule], web: webRules, secrets: secretsRules };
const SKIP_PATH = /(^|\/)(node_modules|dist|build|out|\.git|vendor|coverage|\.next)\//;
const MAX_BYTES = 400_000;
const TEXT = /\.(sol|ts|tsx|js|jsx|mjs|cjs|json|html|htm|vue|svelte|py|go|rs|kt|swift|cs|java|php|rb|toml|yml|yaml|env|md|mdx|liquid|njk|astro|txt)$/i;

export function parseConfig(text: string | null | undefined): ReviewConfig {
  const off: ReviewConfig = { enabled: false, modules: [], ignore: [] };
  if (!text) return off;
  try {
    const j = JSON.parse(text);
    const mods = Array.isArray(j.modules) ? j.modules.filter((m: unknown): m is ModuleId => (MODULES as readonly string[]).includes(String(m))) : [...MODULES];
    return { enabled: j.enabled === true, modules: mods.length ? mods : [...MODULES], ignore: Array.isArray(j.ignore) ? j.ignore.filter((x: unknown) => typeof x === "string").slice(0, 50) : [] };
  } catch {
    return off;
  }
}

function ignored(path: string, ignore: string[]) {
  return ignore.some((g) => (g.startsWith("*.") ? path.endsWith(g.slice(1)) : path === g || path.startsWith(g.endsWith("/") ? g : g + "/")));
}

/** Run the enabled modules over files. `secrets` and `web` ride along with any module list that includes them; pass modules explicitly. */
export function runChecks(files: SourceFile[], opts: { modules?: ModuleId[]; ignore?: string[] } = {}): Finding[] {
  const mods = opts.modules ?? [...MODULES];
  const out: Finding[] = [];
  for (const f of files) {
    if (SKIP_PATH.test(f.path) || !TEXT.test(f.path) || f.text.length > MAX_BYTES || ignored(f.path, opts.ignore ?? [])) continue;
    for (const m of mods) for (const rule of RULES[m]) out.push(...rule(f));
  }
  const order: Record<Severity, number> = { "look-closely": 0, attention: 1, info: 2 };
  return dedupe(out).sort((a, b) => order[a.severity] - order[b.severity] || a.path.localeCompare(b.path) || a.line - b.line);
}
function dedupe(fs: Finding[]) {
  const seen = new Set<string>();
  return fs.filter((f) => {
    const k = `${f.rule}|${f.path}|${f.line}|${f.title}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

const LABEL: Record<Severity, string> = { "look-closely": "Look closely", attention: "Worth a check", info: "Note" };
export const DISCLAIMER = "Information only. These checks read text; they do not run your code, are not an audit, and are not a verdict on your project.";

/** One markdown body (PR comment or job summary). Never contains a secret value: findings carry places only. */
export function renderMarkdown(findings: Finding[], opts: { title?: string; max?: number; modules?: ModuleId[] } = {}): string {
  const max = opts.max ?? 30;
  const lines = [`### ${opts.title ?? "Gully checks"}`, ""];
  if (!findings.length) lines.push(`No findings in the modules checked${opts.modules ? ` (${opts.modules.map((m) => MODULE_INFO[m].name).join(", ")})` : ""}. That does not mean there are none.`);
  for (const f of findings.slice(0, max)) lines.push(`- **${LABEL[f.severity]}** [${MODULE_INFO[f.module].name}] \`${f.path}${f.line ? ":" + f.line : ""}\`: ${f.title}. ${f.detail}`);
  if (findings.length > max) lines.push(`- ...and ${findings.length - max} more.`);
  lines.push("", `_${DISCLAIMER}_`);
  return softenClaims(lines.join("\n")).text;
}

/** SARIF 2.1.0 for GitHub code scanning. Levels: look-closely = warning, attention = warning, info = note (never "error": we never block). */
export function toSarif(findings: Finding[], version = "0.1.1") {
  const rules = [...new Map(findings.map((f) => [f.rule, f])).values()].map((f) => ({ id: f.rule, shortDescription: { text: f.title.slice(0, 120) }, helpUri: "https://github.com/gully-labs/gully-devtools/blob/master/docs/modules.md", properties: { module: f.module } }));
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: { driver: { name: "gully-check", version, informationUri: "https://github.com/gully-labs/gully-check", rules } },
        results: findings.map((f) => ({
          ruleId: f.rule,
          level: f.severity === "info" ? "note" : "warning",
          message: { text: softenClaims(`${f.title}. ${f.detail}`).text },
          locations: [{ physicalLocation: { artifactLocation: { uri: f.path }, region: { startLine: Math.max(1, f.line) } } }],
        })),
      },
    ],
  };
}
export const summarize = (fs: Finding[]) => ({ total: fs.length, lookClosely: fs.filter((f) => f.severity === "look-closely").length, attention: fs.filter((f) => f.severity === "attention").length, info: fs.filter((f) => f.severity === "info").length });
