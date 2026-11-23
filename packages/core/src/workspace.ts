/** Work out what kind of project a folder is, from file names and package.json text. Pure: callers pass the facts. */
export interface WorkspaceFacts {
  files: string[]; // relative paths, forward slashes
  packageJson?: string;
}
export interface WorkspaceInfo {
  frameworks: ("foundry" | "hardhat" | "typescript" | "gully-core-sdk")[];
  hasSolidity: boolean;
  testCommand: string | null;
  notes: string[];
}

export function detectWorkspace(f: WorkspaceFacts): WorkspaceInfo {
  const has = (re: RegExp) => f.files.some((p) => re.test(p));
  const frameworks: WorkspaceInfo["frameworks"] = [];
  const notes: string[] = [];
  let pkg: any = {};
  try {
    pkg = f.packageJson ? JSON.parse(f.packageJson) : {};
  } catch {
    notes.push("package.json could not be read.");
  }
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) } as Record<string, string>;
  if (has(/(^|\/)foundry\.toml$/)) frameworks.push("foundry");
  if (has(/(^|\/)hardhat\.config\.(js|ts|cjs|mjs)$/) || deps.hardhat) frameworks.push("hardhat");
  if (has(/\.tsx?$/) || deps.typescript) frameworks.push("typescript");
  if (Object.keys(deps).some((d) => d.startsWith("@gullylabs/core-"))) frameworks.push("gully-core-sdk");
  const hasSolidity = has(/\.sol$/);
  const testCommand = frameworks.includes("foundry") ? "forge test" : frameworks.includes("hardhat") ? "npx hardhat test" : null;
  if (hasSolidity && !testCommand) notes.push("Solidity files found but no Foundry or Hardhat config.");
  return { frameworks, hasSolidity, testCommand, notes };
}

/** Pieces of the Gully Core SDK API a check can look for in a project. Kept short on purpose. */
export const CORE_SDK_PACKAGES = ["@gullylabs/core-sdk", "@gullylabs/core-connect", "@gullylabs/core-widgets", "@gullylabs/core-cli"] as const;

export interface IntegrationCheck {
  ok: boolean;
  items: { label: string; status: "ok" | "missing" | "attention"; hint?: string }[];
}
/** Offline check of a project's package.json and source text against the Gully Core integration basics. */
export function checkCoreIntegration(packageJson: string | undefined, sourceText: string): IntegrationCheck {
  const items: IntegrationCheck["items"] = [];
  let deps: Record<string, string> = {};
  try {
    const p = packageJson ? JSON.parse(packageJson) : {};
    deps = { ...(p.dependencies ?? {}), ...(p.devDependencies ?? {}) };
  } catch {
    items.push({ label: "package.json", status: "attention", hint: "Could not be read." });
  }
  items.push(deps["@gullylabs/core-sdk"] ? { label: "@gullylabs/core-sdk installed", status: "ok" } : { label: "@gullylabs/core-sdk installed", status: "missing", hint: "npm i @gullylabs/core-sdk" });
  const hardAddr = sourceText.match(/0x[0-9a-fA-F]{40}/g) ?? [];
  items.push(hardAddr.length > 0 ? { label: "Contract addresses", status: "attention", hint: `${hardAddr.length} hard-coded address(es). Read addresses from the SDK address book or gullycore.xyz/manifest.json so they follow the manifest.` } : { label: "Contract addresses", status: "ok" });
  const feeLits = [...sourceText.matchAll(/\b(fee\w*|bps)\w*\s*[:=]\s*(\d+(\.\d+)?)/gi)];
  items.push(feeLits.length > 0 ? { label: "Fee values", status: "attention", hint: "Fee numbers are written in code. Take them from the manifest `fees` block: builders pay 0.30% on their pools, the core caps fees at 0.40%." } : { label: "Fee values", status: "ok" });
  const rpc = sourceText.match(/https?:\/\/[^\s"'`]*(rpc|infura|alchemy|publicnode)[^\s"'`]*/gi) ?? [];
  items.push(rpc.some((u) => !/gullyrpc\.xyz/.test(u)) ? { label: "RPC endpoint", status: "attention", hint: "Another RPC host is used. Gully RPC serves every Gully Core chain: https://rpc.gullyrpc.xyz/gullychain/evm/<chainId> (keyless, 25 req/s per visitor)." } : { label: "RPC endpoint", status: "ok" });
  return { ok: items.every((i) => i.status === "ok"), items };
}
