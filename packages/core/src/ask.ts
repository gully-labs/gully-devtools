import { SYSTEM_PROMPT, softenClaims, untrustedBlock, INFO_ONLY_LINE } from "./safety";

export interface AskOptions {
  endpoint?: string; // default https://api.gullylabs.xyz/api/ask
  token?: string; // Gully ID access token when signed in (see auth.ts)
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  userAgent?: string;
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
}
export interface AskResult {
  id?: string;
  answer: string;
  citations: { n: number; title: string; url: string; source?: string }[];
  softened: number;
  footer: string;
}
export type AskErrorCode = "network" | "rate_limited" | "signed_out" | "upstream" | "bad_input";
export class AskError extends Error {
  constructor(public code: AskErrorCode, message: string, public hint?: string) {
    super(message);
  }
}

export const ASK_ENDPOINT = "https://api.gullylabs.xyz/api/ask";

/** Build the single question string: chosen context first (as untrusted data), then the question. */
export function buildQuestion(input: AskInput): string {
  const parts: string[] = [];
  for (const c of input.context ?? []) parts.push(untrustedBlock(c.label, c.body));
  parts.push(input.question.trim());
  return parts.join("\n\n");
}

export async function ask(input: AskInput, opts: AskOptions = {}): Promise<AskResult> {
  if (!input.question.trim()) throw new AskError("bad_input", "Type a question first.");
  const f = opts.fetchImpl ?? fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 60_000);
  let res: Response;
  try {
    res = await f(opts.endpoint ?? ASK_ENDPOINT, {
      method: "POST",
      redirect: "error",
      signal: ctl.signal,
      headers: {
        "content-type": "application/json",
        "x-requested-with": "gully", // required by the Ask API (website/server/ask.mjs)
        "user-agent": opts.userAgent ?? "gully-devtools/0.1.0",
        ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
      },
      body: JSON.stringify({ question: buildQuestion(input), history: (input.history ?? []).slice(-4), client: "devtools", system: SYSTEM_PROMPT }),
    });
  } catch (e) {
    throw new AskError("network", (e as Error).name === "AbortError" ? "Gully AI did not answer in time." : "Could not reach Gully AI.", "Check your network and try again.");
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 429) throw new AskError("rate_limited", "Gully AI is busy or your limit is used up.", "Try again in a minute, or sign in for a higher limit.");
  if (res.status === 401) throw new AskError("signed_out", "Sign in with Gully ID to use this.", "Run: gully login");
  if (!res.ok) throw new AskError("upstream", `Gully AI answered with an error (${res.status}).`);
  let j: any;
  try {
    j = await res.json();
  } catch {
    throw new AskError("upstream", "Gully AI sent an unreadable answer.");
  }
  const soft = softenClaims(String(j?.answer ?? ""));
  return {
    id: typeof j?.id === "string" ? j.id : undefined,
    answer: soft.text,
    citations: Array.isArray(j?.citations)
      ? j.citations.slice(0, 12).map((c: any, i: number) => ({ n: Number(c?.n ?? i + 1), title: String(c?.title ?? "").slice(0, 160), url: String(c?.url ?? ""), source: c?.source }))
      : [],
    softened: soft.changed,
    footer: INFO_ONLY_LINE,
  };
}
