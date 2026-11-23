/**
 * Gully credits client (user side, read-only). Aligned with gully-rpc `credits/` (PR #65, flags off, service on
 * 127.0.0.1:4392 behind Caddy): `GET {api}/v1/me/balance` with a Gully ID bearer answers
 * `{ sub, parts: { paid, plan, promo }, total }` in integer micro-USD (1 USD = 1,000,000). Credits ARE prepaid USD and never expire.
 * Errors answer `{ error, code }`. Top-up (`POST /v1/me/topup {cents}`) opens a Gully Pay hosted checkout; tools only link to it.
 * ASSUMED: the public host. The chip docs use `https://credits.gullylabs.xyz`; the service is not deployed yet.
 * The product-side client `@gullylabs/credits` (reserve/commit with a product token) is for servers; developer tools never hold a product token.
 */
export const CREDITS_API = "https://credits.gullylabs.xyz";

export interface CreditsBalance {
  totalMicro: number;
  paidMicro: number;
  planMicro: number;
  promoMicro: number;
  /** Total in US dollars. */
  usd: number;
  entitlements: Record<string, unknown> | null;
}
export class CreditsError extends Error {
  constructor(public code: "signed_out" | "network" | "upstream", message: string) {
    super(message);
  }
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
export function parseBalance(j: any): CreditsBalance {
  const p = j?.parts ?? {};
  const total = n(j?.total);
  return { totalMicro: total, paidMicro: n(p.paid), planMicro: n(p.plan), promoMicro: n(p.promo), usd: total / 1e6, entitlements: j?.entitlements && typeof j.entitlements === "object" ? j.entitlements : null };
}

export async function getBalance(token: string | undefined, f: typeof fetch = fetch, api = CREDITS_API): Promise<CreditsBalance> {
  if (!token) throw new CreditsError("signed_out", "Sign in with Gully ID to see your credits.");
  const r = await f(`${api}/v1/me/balance`, { headers: { authorization: `Bearer ${token}`, accept: "application/json" }, redirect: "error", cache: "no-store" }).catch(() => {
    throw new CreditsError("network", "Could not reach Gully credits.");
  });
  if (r.status === 401 || r.status === 403) throw new CreditsError("signed_out", "Your sign-in expired. Sign in again.");
  if (!r.ok) throw new CreditsError("upstream", `Credits answered with an error (${r.status}).`);
  return parseBalance(await r.json());
}

export const formatUsd = (micro: number) => `$${(micro / 1e6).toFixed(micro % 10_000 === 0 ? 2 : 4)}`;

/** "$12.00 in credits (paid $10.00, plan $2.00, promo $0.00). Credits never expire." */
export function formatCredits(b: CreditsBalance): string {
  return `${formatUsd(b.totalMicro)} in credits (paid ${formatUsd(b.paidMicro)}, plan ${formatUsd(b.planMicro)}, promo ${formatUsd(b.promoMicro)}). Credits never expire.`;
}
