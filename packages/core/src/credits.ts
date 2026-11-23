/**
 * Credits ("gcredits") client. The credits ledger is built by another lane (design/gully-credits-2026-11-23, not
 * present when this was written), so the route and field names here are an ASSUMED contract kept in one place.
 * Change `CREDITS_ENDPOINT` and `parseBalance` when the ledger API is final. Tests use a fake fetch.
 */
export const CREDITS_ENDPOINT = "https://api.gullylabs.xyz/api/credits/balance";

export interface CreditsBalance {
  credits: number;
  usd: number | null;
  plan: string | null;
}
export class CreditsError extends Error {
  constructor(public code: "signed_out" | "network" | "upstream", message: string) {
    super(message);
  }
}

export function parseBalance(j: any): CreditsBalance {
  const credits = Number(j?.credits ?? j?.balance ?? 0);
  return { credits: Number.isFinite(credits) ? credits : 0, usd: typeof j?.usd === "number" ? j.usd : typeof j?.balanceUsd === "number" ? j.balanceUsd : null, plan: typeof j?.plan === "string" ? j.plan : null };
}

export async function getBalance(token: string | undefined, f: typeof fetch = fetch, endpoint = CREDITS_ENDPOINT): Promise<CreditsBalance> {
  if (!token) throw new CreditsError("signed_out", "Sign in with Gully ID to see your credits.");
  const r = await f(endpoint, { headers: { authorization: `Bearer ${token}`, "x-requested-with": "gully", accept: "application/json" }, redirect: "error" }).catch(() => {
    throw new CreditsError("network", "Could not reach Gully credits.");
  });
  if (r.status === 401) throw new CreditsError("signed_out", "Your sign-in expired. Sign in again.");
  if (!r.ok) throw new CreditsError("upstream", `Credits answered with an error (${r.status}).`);
  return parseBalance(await r.json());
}

/** "12 credits (about $0.12)". Cost is always shown before a heavy job (product rule). */
export function formatCredits(b: CreditsBalance): string {
  const usd = b.usd !== null ? ` (about $${b.usd.toFixed(2)})` : "";
  return `${b.credits.toLocaleString("en-US")} credits${usd}`;
}
