import crypto from "node:crypto";
import { diffSources, renderReport, type DiffReport } from "@gullylabs/devtools-core";
import { MODULE_INFO, parseConfig, renderMarkdown, runChecks, type Finding, type SourceFile } from "@gullylabs/devtools-checks";

/**
 * Gully PR review app: a minimal webhook handler, NOT deployed. Read-only on code; its only write is ONE comment per
 * pull request (created once, then edited). It never approves, requests changes, merges or sets a check conclusion.
 * Permissions asked for at registration: Contents: read, Pull requests: write (comments only), Metadata: read.
 * Opt-in per repo: `.github/gully-review.json` on the BASE branch: {"enabled": true, "modules": ["core","swoop","rpc","pay","id","multisig","web","secrets"], "ignore": ["docs"]}.
 */
export const MARKER = "<!-- gully-contract-review -->";
export const CONFIG_PATH = ".github/gully-review.json";
export const LIMITS = { files: 40, bytesPerFile: 200_000 };

export interface ChangedFile {
  path: string;
  status: "added" | "modified" | "removed" | "renamed";
  previousPath?: string;
  /** 1-based line numbers added or changed on the head side, from the diff patch. When present, findings outside them are dropped. */
  changedLines?: number[];
}
/** The only GitHub operations the handler can use. Everything else is impossible by construction. */
export interface GitHubPort {
  readFile(repo: string, path: string, ref: string): Promise<string | null>;
  listChangedFiles(repo: string, pr: number): Promise<ChangedFile[]>;
  findOwnComment(repo: string, pr: number, marker: string): Promise<number | null>;
  createComment(repo: string, pr: number, body: string): Promise<void>;
  updateComment(repo: string, commentId: number, body: string): Promise<void>;
}

export function verifySignature(secret: string, rawBody: string | Buffer, header: string | undefined): boolean {
  if (!header || !header.startsWith("sha256=") || !secret) return false;
  const want = crypto.createHmac("sha256", secret).update(rawBody).digest();
  let got: Buffer;
  try {
    got = Buffer.from(header.slice(7), "hex");
  } catch {
    return false;
  }
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

export interface Outcome {
  status: number;
  action: "ignored" | "disabled" | "no-changes" | "commented" | "updated";
  reason?: string;
}

interface PrEvent {
  action: string;
  number: number;
  repository: { full_name: string };
  pull_request: { base: { sha: string }; head: { sha: string; repo?: { full_name: string } | null }; draft?: boolean };
}

/** Parse the added/changed head-side line numbers from a unified-diff patch. */
export function changedLinesFromPatch(patch: string | undefined): number[] | undefined {
  if (!patch) return undefined;
  const lines: number[] = [];
  let n = 0;
  for (const l of patch.split("\n")) {
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
    if (h) {
      n = Number(h[1]);
      continue;
    }
    if (l.startsWith("+") && !l.startsWith("+++")) lines.push(n++);
    else if (!l.startsWith("-")) n++;
  }
  return lines;
}

/** Handle one webhook delivery. `raw` must be the exact bytes GitHub sent. */
export async function handleWebhook(opts: { secret: string; event: string | undefined; signature: string | undefined; raw: string; gh: GitHubPort }): Promise<Outcome> {
  if (!verifySignature(opts.secret, opts.raw, opts.signature)) return { status: 401, action: "ignored", reason: "bad signature" };
  if (opts.event !== "pull_request") return { status: 200, action: "ignored", reason: "not a pull request event" };
  let ev: PrEvent;
  try {
    ev = JSON.parse(opts.raw);
  } catch {
    return { status: 400, action: "ignored", reason: "bad json" };
  }
  if (!["opened", "synchronize", "reopened", "ready_for_review"].includes(ev.action)) return { status: 200, action: "ignored", reason: `action ${ev.action}` };
  if (ev.pull_request.draft) return { status: 200, action: "ignored", reason: "draft" };
  const repo = ev.repository.full_name;
  const headRepo = ev.pull_request.head.repo?.full_name ?? repo; // forks: content is read through the API as data, never executed

  // Opt-in per repository: the file must exist on the BASE branch (a PR cannot switch the review on for itself).
  const cfg = parseConfig(await opts.gh.readFile(repo, CONFIG_PATH, ev.pull_request.base.sha));
  if (!cfg.enabled) return { status: 200, action: "disabled", reason: "repo has not opted in" };

  const changed = (await opts.gh.listChangedFiles(repo, ev.number)).filter((f) => f.status !== "removed").slice(0, LIMITS.files);
  const findings: Finding[] = [];
  const warnings: string[] = [];
  let diff: DiffReport = { findings: [], contractsAdded: [], contractsRemoved: [], warnings: [] };
  let analysed = 0;
  const files: SourceFile[] = [];
  const lineSets = new Map<string, Set<number> | null>();
  for (const f of changed) {
    const after = (await opts.gh.readFile(headRepo, f.path, ev.pull_request.head.sha)) ?? "";
    if (after.length > LIMITS.bytesPerFile) {
      warnings.push(`${f.path} is larger than ${LIMITS.bytesPerFile / 1000} KB and was skipped.`);
      continue;
    }
    analysed++;
    files.push({ path: f.path, text: after });
    lineSets.set(f.path, f.changedLines ? new Set(f.changedLines) : null);
    if (cfg.modules.includes("core") && f.path.endsWith(".sol")) {
      const before = f.status === "added" ? "" : (await opts.gh.readFile(repo, f.previousPath ?? f.path, ev.pull_request.base.sha)) ?? "";
      if (before.length <= LIMITS.bytesPerFile) {
        const r = diffSources(before, after);
        diff.findings.push(...r.findings.map((x) => ({ ...x, contract: `${f.path}:${x.contract}` })));
        diff.contractsAdded.push(...r.contractsAdded.map((c) => `${f.path}:${c}`));
        diff.contractsRemoved.push(...r.contractsRemoved.map((c) => `${f.path}:${c}`));
        diff.warnings.push(...r.warnings.map((w) => `${f.path}: ${w}`));
      }
    }
  }
  for (const x of runChecks(files, { modules: cfg.modules, ignore: cfg.ignore })) {
    const set = lineSets.get(x.path);
    if (set && x.line > 0 && !set.has(x.line)) continue; // only what this PR touches
    findings.push(x);
  }
  if (analysed === 0 && warnings.length === 0) return { status: 200, action: "no-changes", reason: "no files to check" };
  if (findings.length === 0 && diff.findings.length === 0 && warnings.length === 0 && diff.contractsAdded.length === 0) {
    // Nothing to say: stay quiet unless we already commented (then update to say so).
    const existing = await opts.gh.findOwnComment(repo, ev.number, MARKER);
    if (!existing) return { status: 200, action: "no-changes", reason: "no findings" };
  }

  let body = `${MARKER}\n`;
  if (diff.findings.length || diff.contractsAdded.length || diff.warnings.length) body += renderReport(diff, { title: "Gully contract diff summary", max: 30 }) + "\n\n";
  body += renderMarkdown(findings, { title: `Gully checks (${cfg.modules.map((m) => MODULE_INFO[m].name).join(", ")})`, max: 30 });
  if (warnings.length) body += `\n\nSkipped: ${warnings.slice(0, 5).join(" ")}`;
  body += `\n\n<sub>Gully Labs reads changed files as text. It does not run them and never approves or blocks a pull request. Change the modules or turn this off in \`${CONFIG_PATH}\`.</sub>`;
  const existing = await opts.gh.findOwnComment(repo, ev.number, MARKER);
  if (existing) {
    await opts.gh.updateComment(repo, existing, body);
    return { status: 200, action: "updated" };
  }
  await opts.gh.createComment(repo, ev.number, body);
  return { status: 200, action: "commented" };
}
