import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Oriden sign-in for tools without a browser redirect: OAuth 2.0 Device Authorization Grant (RFC 8628).
 * NOT OPEN YET: checked live on 2026-12-22, https://oriden.xyz/oauth2/device/auth answers 401 invalid_client because the
 * public client `gully-devtools` is not registered. Until it is, no help text or menu offers sign-in.
 */
export interface DeviceConfig {
  issuer: string;
  clientId: string;
  scope: string;
}
export const DEVICE_DEFAULTS: DeviceConfig = { issuer: "https://oriden.xyz", clientId: "gully-devtools", scope: "openid offline_access ask" };

export interface DeviceStart {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete?: string;
  expiresIn: number;
  interval: number;
}
export interface Tokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // ms epoch
}

export class AuthError extends Error {
  constructor(public code: "denied" | "expired" | "network" | "upstream", message: string) {
    super(message);
  }
}

export async function startDeviceLogin(cfg: DeviceConfig = DEVICE_DEFAULTS, f: typeof fetch = fetch): Promise<DeviceStart> {
  const r = await f(`${cfg.issuer}/oauth2/device/auth`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: cfg.clientId, scope: cfg.scope }), redirect: "error" }).catch(() => {
    throw new AuthError("network", "Could not reach Oriden.");
  });
  if (r.status === 401) throw new AuthError("upstream", "Sign-in for this tool is not open yet. Everything else works without it.");
  if (!r.ok) throw new AuthError("upstream", `Oriden refused the sign-in request (${r.status}).`);
  const j: any = await r.json();
  return { deviceCode: j.device_code, userCode: j.user_code, verificationUri: j.verification_uri, verificationUriComplete: j.verification_uri_complete, expiresIn: Number(j.expires_in ?? 600), interval: Number(j.interval ?? 5) };
}

/** Poll until the person approves in the browser. `sleep` is injectable for tests. */
export async function pollDeviceLogin(start: DeviceStart, cfg: DeviceConfig = DEVICE_DEFAULTS, f: typeof fetch = fetch, sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)), now: () => number = Date.now): Promise<Tokens> {
  const deadline = now() + start.expiresIn * 1000;
  let interval = Math.max(1, start.interval);
  while (now() < deadline) {
    await sleep(interval * 1000);
    const r = await f(`${cfg.issuer}/oauth2/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:device_code", device_code: start.deviceCode, client_id: cfg.clientId }),
      redirect: "error",
    }).catch(() => {
      throw new AuthError("network", "Could not reach Oriden.");
    });
    const j: any = await r.json().catch(() => ({}));
    if (r.ok && j.access_token) return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: now() + Number(j.expires_in ?? 3600) * 1000 };
    if (j.error === "authorization_pending") continue;
    if (j.error === "slow_down") {
      interval += 5;
      continue;
    }
    if (j.error === "access_denied") throw new AuthError("denied", "Sign-in was declined.");
    if (j.error === "expired_token") throw new AuthError("expired", "The code expired. Start again.");
    throw new AuthError("upstream", "Oriden returned an unexpected answer.");
  }
  throw new AuthError("expired", "The code expired. Start again.");
}

/** Token storage. Order: an injected keychain (editor SecretStorage, desktop OS keychain), else a 0600 file. Never logged. */
export interface TokenStore {
  load(): Promise<Tokens | null>;
  save(t: Tokens): Promise<void>;
  clear(): Promise<void>;
}
export class FileTokenStore implements TokenStore {
  constructor(private file = path.join(os.homedir(), ".gully", "devtools-auth.json")) {}
  async load() {
    try {
      const j = JSON.parse(fs.readFileSync(this.file, "utf8"));
      return typeof j.accessToken === "string" ? (j as Tokens) : null;
    } catch {
      return null;
    }
  }
  async save(t: Tokens) {
    fs.mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 });
    fs.writeFileSync(this.file, JSON.stringify(t), { mode: 0o600 });
  }
  async clear() {
    try {
      fs.rmSync(this.file);
    } catch {
      /* already gone */
    }
  }
}
export class MemoryTokenStore implements TokenStore {
  private t: Tokens | null = null;
  async load() {
    return this.t;
  }
  async save(t: Tokens) {
    this.t = t;
  }
  async clear() {
    this.t = null;
  }
}
/** Access token if still valid (60 s margin). Refresh is the caller's job (needs the issuer), see SPEC. */
export async function currentToken(store: TokenStore, now = Date.now()): Promise<string | undefined> {
  const t = await store.load();
  return t && t.expiresAt - 60_000 > now ? t.accessToken : undefined;
}
