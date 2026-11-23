import crypto from "node:crypto";
import { diffSources, renderReport, type DiffReport } from "@gullylabs/devtools-core";

/**
 * Gully PR review app: a minimal webhook handler, NOT deployed. Read-only on code; its only write is ONE comment per
 * pull request (created once, then edited). It never approves, requests changes, merges or sets a check conclusion.
 * Permissions asked for at registration: Contents: read, Pull requests: write (comments only), Metadata: read.
 */
export const MARKER = "<!-- gully-contract-review -->";
export const CONFIG_PATH = ".github/gully-review.json";
export const LIMITS = { files: 20, bytesPerFile: 200_000 };

/** The only GitHub operations the handler can use. Everything else is impossible by construction. */
export interface GitHubPort {
  readFile(repo: string, path: string, ref: string): Promise<string | null>;
  listChangedSolidity(repo: string, pr: number): Promise<{ path: string; status: "added" | "modified" | "removed" | "renamed"; previousPath?: string }[]>;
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
  action: "ignored" | "disabled" | "no-contracts" | "commented" | "updated";
  reason?: string;
}

interface PrEvent {
  action: string;
  number: number;
  repository: { full_name: string };
  pull_request: { base: { sha: string }; head: { sha: string; repo?: { full_name: string } | null }; draft?: boolean };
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
  // Forks: head content comes from the fork but we only read it through the API as data; nothing is executed.
  const headRepo = ev.pull_request.head.repo?.full_name ?? repo;

  // Opt-in per repository: the file must exist on the BASE branch (a PR cannot switch the review on for itself).
  const cfgText = await opts.gh.readFile(repo, CONFIG_PATH, ev.pull_request.base.sha);
  let enabled = false;
  try {
    enabled = cfgText ? JSON.parse(cfgText).enabled === true : false;
  } catch {
    enabled = false;
  }
  if (!enabled) return { status: 200, action: "disabled", reason: "repo has not opted in" };

  const changed = (await opts.gh.listChangedSolidity(repo, ev.number)).slice(0, LIMITS.files);
  const merged: DiffReport = { findings: [], contractsAdded: [], contractsRemoved: [], warnings: [] };
  let analysed = 0;
  for (const f of changed) {
    const before = f.status === "added" ? "" : (await opts.gh.readFile(repo, f.previousPath ?? f.path, ev.pull_request.base.sha)) ?? "";
    const after = f.status === "removed" ? "" : (await opts.gh.readFile(headRepo, f.path, ev.pull_request.head.sha)) ?? "";
    if (before.length > LIMITS.bytesPerFile || after.length > LIMITS.bytesPerFile) {
      merged.warnings.push(`${f.path} is larger than ${LIMITS.bytesPerFile / 1000} KB and was skipped.`);
      continue;
    }
    const r = diffSources(before, after);
    analysed++;
    for (const x of r.findings) merged.findings.push({ ...x, contract: `${f.path}:${x.contract}` });
    merged.contractsAdded.push(...r.contractsAdded.map((c) => `${f.path}:${c}`));
    merged.contractsRemoved.push(...r.contractsRemoved.map((c) => `${f.path}:${c}`));
    merged.warnings.push(...r.warnings.map((w) => `${f.path}: ${w}`));
  }
  if (analysed === 0 && merged.warnings.length === 0) return { status: 200, action: "no-contracts", reason: "no Solidity changes" };

  const body = `${MARKER}\n${renderReport(merged, { title: "Gully contract diff summary", max: 30 })}\n\n<sub>Gully Labs reads the changed .sol files as text. It does not run them. Turn this off by setting \`enabled\` to false in \`${CONFIG_PATH}\`.</sub>`;
  const existing = await opts.gh.findOwnComment(repo, ev.number, MARKER);
  if (existing) {
    await opts.gh.updateComment(repo, existing, body);
    return { status: 200, action: "updated" };
  }
  await opts.gh.createComment(repo, ev.number, body);
  return { status: 200, action: "commented" };
}
