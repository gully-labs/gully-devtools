import { API_BASE, USER_AGENT } from "./api";
import { softenClaims, untrustedBlock, INFO_ONLY_LINE } from "./safety";

export interface AskOptions {
  endpoint?: string;
  token?: string; // Oriden access token when signed in (see auth.ts)
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}
export interface AskTurn {
  role: "user" | "assistant";
  content: string;
}
export interface AskInput {
  question: string;
  history?: AskTurn[];
  /** Context the user explicitly chose to send (selection, file). Wrapped as untrusted data. */
  context?: { label: string; body: string }[];
  /** Only the matching doc sections, no written answer. Never counted against the free answers. */
  docsOnly?: boolean;
}
/**
 * answer: written from the docs. general: written, not from the docs. retrieval_only: matching doc sections, nothing written.
 * not_in_docs: the docs do not cover it.
 */
export type AskMode = "answer" | "general" | "retrieval_only" | "not_in_docs";
export interface AskResult {
  answer: string;
  mode: AskMode;
  /** False when nothing was written for this question (doc sections only, or not covered). */
  written: boolean;
  /** Why nothing was written, or the "general answer" label. Always shown to the person. */
  note?: string;
  citations: { n: number; title: string; url: string }[];
  softened: number;
  footer: string;
}
export type AskErrorCode = "network" | "rate_limited" | "signed_out" | "upstream" | "bad_input";
export class AskError extends Error {
  constructor(public code: AskErrorCode, message: string, public hint?: string) {
    super(message);
  }
}

export const ASK_ENDPOINT = API_BASE + "/v1/ask";
/** The live API refuses a longer question (400 bad_question). */
export const MAX_QUESTION = 2000;

/** Build the single question string: chosen context first (as untrusted data), then the question. */
export function buildQuestion(input: AskInput): string {
  const parts: string[] = [];
  for (const c of input.context ?? []) parts.push(untrustedBlock(c.label, c.body));
  parts.push(input.question.trim());
  return parts.join("\n\n");
}

/** Characters left for the context body, after the question, the label and the wrapping. */
export function contextRoom(input: AskInput): number {
  const empty = { ...input, context: (input.context ?? []).map((c) => ({ label: c.label, body: "" })) };
  return Math.max(0, MAX_QUESTION - buildQuestion(empty).length - 20);
}

export async function ask(input: AskInput, opts: AskOptions = {}): Promise<AskResult> {
  if (input.question.trim().length < 2) throw new AskError("bad_input", "Type a question first.");
  const question = buildQuestion(input);
  if (question.length > MAX_QUESTION) throw new AskError("bad_input", `That is ${question.length.toLocaleString("en-US")} characters. Zayden takes up to ${MAX_QUESTION.toLocaleString("en-US")}.`, "Ask about a smaller part.");
  const f = opts.fetchImpl ?? fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 60_000);
  let res: Response;
  let j: any;
  try {
    res = await f(opts.endpoint ?? ASK_ENDPOINT, {
      method: "POST",
      redirect: "error",
      signal: ctl.signal,
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": USER_AGENT, ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
      body: JSON.stringify({ question, history: (input.history ?? []).slice(-4), ...(input.docsOnly ? { docsOnly: true } : { general: true }) }),
    });
    j = await res.json().catch(() => null);
  } catch (e) {
    throw new AskError("network", (e as Error).name === "AbortError" ? "Zayden did not answer in time." : "Could not reach Zayden.", "Check your network and try again.");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new AskError("rate_limited", "Too many questions in a minute.", "Wait a minute and try again.");
  if (res.status === 401) throw new AskError("signed_out", "Zayden did not accept the sign-in.");
  if (res.status === 400) throw new AskError("bad_input", String(j?.error?.message ?? "Zayden refused the question.").slice(0, 300));
  if (!res.ok) throw new AskError("upstream", `Zayden answered with an error (${res.status}).`);
  if (typeof j?.answer !== "string") throw new AskError("upstream", "Zayden sent an unreadable answer.");
  const mode: AskMode = ["answer", "general", "retrieval_only", "not_in_docs"].includes(j.mode) ? j.mode : "answer";
  const written = mode === "answer" || mode === "general";
  const soft = softenClaims(written ? j.answer : String(j.body ?? j.answer));
  let note: string | undefined;
  if (mode === "general") note = String(j.label ?? "General answer, not from the docs. It can be wrong: check anything that matters.");
  else if (input.docsOnly) note = undefined;
  else if (j.state === "signin_required") note = "Your free written answers are used up, so these are only the matching doc sections. Ask on https://askzayden.xyz signed in for more.";
  else if (mode === "retrieval_only") note = String(j.notice ?? "No written answer right now. These are the matching doc sections.");
  return {
    answer: soft.text,
    mode,
    written,
    note,
    citations: Array.isArray(j.citations)
      ? j.citations.slice(0, 12).map((c: any, i: number) => ({ n: Number(c?.n ?? i + 1), title: [c?.title, c?.section].filter(Boolean).join(": ").slice(0, 160), url: String(c?.url ?? "") })).filter((c: { url: string }) => /^https:\/\//.test(c.url))
      : [],
    softened: soft.changed,
    footer: INFO_ONLY_LINE,
  };
}
