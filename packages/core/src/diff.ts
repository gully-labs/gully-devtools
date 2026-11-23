import { parseSolidity, type ContractInfo, type FnInfo, type VarInfo } from "./solidity";

export type Severity = "info" | "attention" | "look-closely";
export type Area = "interface" | "access" | "upgrade" | "storage" | "fees" | "funds";
export interface Finding {
  severity: Severity;
  area: Area;
  contract: string;
  title: string;
  detail: string;
}
export interface DiffReport {
  findings: Finding[];
  contractsAdded: string[];
  contractsRemoved: string[];
  warnings: string[];
}

/** Gully Core rules the diff is compared with (CLAUDE.md, owner 2026-11-05 and 2026-11-10). Informational only. */
export const GULLY_CORE_FEES = { builderBps: 30, capBps: 40, kre8TradeBps: 100, routerOffCoreBps: 15 } as const;

const FEE_NAME = /(fee|bps|tax|royalt|commission|rake)/i;
const ACCESS_MODS = /^(only\w+|auth\w*|requiresAuth|whenNotPaused|isOwner|restricted)$/;
const UPGRADE_SIGNALS: [RegExp, string][] = [
  [/\bdelegatecall\b/, "uses delegatecall"],
  [/\bselfdestruct\b/, "uses selfdestruct"],
  [/\bupgradeTo(AndCall)?\b/, "has an upgrade function"],
  [/\b_authorizeUpgrade\b/, "has an upgrade check"],
  [/\bUUPSUpgradeable|TransparentUpgradeableProxy|ERC1967\w*|Initializable\b/, "is built to be upgraded or proxied"],
];

const byName = <T extends { name: string }>(xs: T[]) => new Map(xs.map((x) => [x.name, x]));
const fnKey = (f: FnInfo) => `${f.kind === "function" ? f.name : f.kind}(${f.params})`;

function num(init: string | null): number | null {
  if (!init) return null;
  const m = /^\s*(\d[\d_]*)(\s*(?:\/|\*)\s*\d+)?/.exec(init.replace(/\(|\)/g, ""));
  if (!m) return null;
  return Number(m[1]!.replace(/_/g, ""));
}

/** Percent-of-trade meaning of a fee-looking number, only when the unit is clear from the name or value. */
export function feeAsBps(name: string, value: number): number | null {
  if (/bps/i.test(name)) return value;
  if (/(pips|ppm)/i.test(name)) return value / 100;
  return null;
}

function usesUpgrade(c: ContractInfo): string[] {
  const hay = c.bases.join(" ") + "\n" + c.body;
  return UPGRADE_SIGNALS.filter(([re]) => re.test(hay)).map(([, t]) => t);
}

export function diffSources(oldSrc: string, newSrc: string): DiffReport {
  const o = parseSolidity(oldSrc);
  const n = parseSolidity(newSrc);
  const findings: Finding[] = [];
  const add = (f: Finding) => findings.push(f);
  const oc = byName(o.contracts);
  const nc = byName(n.contracts);
  const contractsAdded = [...nc.keys()].filter((k) => !oc.has(k));
  const contractsRemoved = [...oc.keys()].filter((k) => !nc.has(k));

  for (const [name, cn] of nc) {
    const co = oc.get(name);
    if (!co) {
      for (const s of usesUpgrade(cn)) add({ severity: "attention", area: "upgrade", contract: name, title: "New contract " + s, detail: `${name} is new and ${s}.` });
      continue;
    }
    // --- interface ---
    const fo = new Map(co.functions.map((f) => [fnKey(f), f]));
    const fn = new Map(cn.functions.map((f) => [fnKey(f), f]));
    for (const [k, f] of fn) {
      if (!fo.has(k) && f.selector) {
        const gated = f.modifiers.some((m) => ACCESS_MODS.test(m));
        add({
          severity: f.mutability === "payable" || (!gated && f.mutability === "nonpayable") ? "attention" : "info",
          area: "interface",
          contract: name,
          title: `New ${f.visibility} function ${f.name}(${f.params})`,
          detail: `Selector ${f.selector}. ${f.mutability === "view" || f.mutability === "pure" ? "Read only." : gated ? `Restricted by ${f.modifiers.filter((m) => ACCESS_MODS.test(m)).join(", ")}.` : "Changes state and has no access modifier in the source: check who can call it."}`,
        });
      }
    }
    for (const [k, f] of fo) {
      if (!fn.has(k) && f.selector) add({ severity: "attention", area: "interface", contract: name, title: `Removed function ${f.name}(${f.params})`, detail: `Selector ${f.selector} no longer exists. Callers and integrations that use it will fail.` });
    }
    for (const [k, f] of fn) {
      const p = fo.get(k);
      if (!p) continue;
      if (p.visibility !== f.visibility) {
        add({ severity: ["public", "external"].includes(f.visibility) ? "attention" : "info", area: "interface", contract: name, title: `${f.name}: visibility ${p.visibility} to ${f.visibility}`, detail: ["public", "external"].includes(f.visibility) ? "It can now be called from outside." : "It can no longer be called from outside." });
      }
      if (p.mutability !== f.mutability) add({ severity: f.mutability === "payable" ? "attention" : "info", area: "funds", contract: name, title: `${f.name}: ${p.mutability} to ${f.mutability}`, detail: f.mutability === "payable" ? "It now accepts native coin." : "Its state mutability changed." });
      const ap = p.modifiers.filter((m) => ACCESS_MODS.test(m));
      const af = f.modifiers.filter((m) => ACCESS_MODS.test(m));
      for (const m of ap) if (!af.includes(m)) add({ severity: "look-closely", area: "access", contract: name, title: `${f.name}: ${m} removed`, detail: `The restriction ${m} is gone, so a wider set of callers may reach ${f.name}.` });
      for (const m of af) if (!ap.includes(m)) add({ severity: "info", area: "access", contract: name, title: `${f.name}: ${m} added`, detail: `${f.name} is now restricted by ${m}.` });
    }
    // --- access control bases and admin functions ---
    for (const b of cn.bases) if (!co.bases.includes(b) && /(Ownable|AccessControl|Pausable)/.test(b)) add({ severity: "attention", area: "access", contract: name, title: `Now inherits ${b}`, detail: "New admin powers may exist. List who holds them." });
    for (const b of co.bases) if (!cn.bases.includes(b) && /(Ownable|AccessControl)/.test(b)) add({ severity: "look-closely", area: "access", contract: name, title: `No longer inherits ${b}`, detail: "Admin rights moved or removed: check that ownership and roles still work as intended." });
    // --- upgradeability ---
    const uo = new Set(usesUpgrade(co));
    for (const s of usesUpgrade(cn)) if (!uo.has(s)) add({ severity: "look-closely", area: "upgrade", contract: name, title: `Now ${s}`, detail: "This changes who can change the code after deployment." });
    for (const s of uo) if (!usesUpgrade(cn).includes(s)) add({ severity: "info", area: "upgrade", contract: name, title: `No longer ${s}`, detail: "Check that existing deployments are not left without an upgrade path they rely on." });
    // --- storage layout ---
    const upgradable = usesUpgrade(co).length > 0 || usesUpgrade(cn).length > 0;
    const slots = (c: ContractInfo) => c.vars.filter((v) => !v.constant && !v.immutable);
    const so = slots(co);
    const sn = slots(cn);
    storageCompare(name, so, sn, upgradable, add);
    // --- fees ---
    feeCompare(name, co, cn, add);
    // --- funds movement ---
    const callValue = (c: ContractInfo) => (c.body.match(/\.call\{\s*value\s*:/g) ?? []).length + (c.body.match(/\.(transfer|send)\(/g) ?? []).length;
    if (callValue(cn) > callValue(co)) add({ severity: "attention", area: "funds", contract: name, title: "More native-coin transfers", detail: `${callValue(co)} before, ${callValue(cn)} now. Check recipients and reentrancy guards.` });
  }
  for (const r of contractsRemoved) add({ severity: "attention", area: "interface", contract: r, title: "Contract removed", detail: `${r} is not in the new source.` });
  const order: Record<Severity, number> = { "look-closely": 0, attention: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);
  return { findings, contractsAdded, contractsRemoved, warnings: [...o.warnings, ...n.warnings] };
}

function storageCompare(name: string, so: VarInfo[], sn: VarInfo[], upgradable: boolean, add: (f: Finding) => void) {
  const prefixOk = so.every((v, i) => sn[i] && sn[i]!.name === v.name && sn[i]!.type === v.type);
  if (prefixOk) {
    if (sn.length > so.length) add({ severity: "info", area: "storage", contract: name, title: `${sn.length - so.length} state variable(s) added at the end`, detail: `Added: ${sn.slice(so.length).map((v) => v.name).join(", ")}. Appending is the safe way to grow storage in a proxy.` });
    return;
  }
  const changed = so.findIndex((v, i) => !sn[i] || sn[i]!.name !== v.name || sn[i]!.type !== v.type);
  add({
    severity: upgradable ? "look-closely" : "attention",
    area: "storage",
    contract: name,
    title: "State variable order or types changed",
    detail: `First difference at position ${changed + 1} (${so[changed]?.type} ${so[changed]?.name} before, ${sn[changed] ? sn[changed]!.type + " " + sn[changed]!.name : "nothing"} now). ${upgradable ? "In an upgradeable contract this can corrupt existing data: compare with the deployed layout (forge inspect <Contract> storage-layout)." : "A fresh deployment is fine; an already-deployed proxy would break."}`,
  });
}

function feeCompare(name: string, co: ContractInfo, cn: ContractInfo, add: (f: Finding) => void) {
  const o = new Map(co.vars.filter((v) => FEE_NAME.test(v.name)).map((v) => [v.name, v]));
  for (const v of cn.vars.filter((x) => FEE_NAME.test(x.name))) {
    const p = o.get(v.name);
    const nv = num(v.init);
    const pv = p ? num(p.init) : null;
    if (nv === null) continue;
    if (p && pv === nv) continue;
    const bps = feeAsBps(v.name, nv);
    const ruleNote =
      bps === null
        ? "Unit not clear from the name: compare with the Gully Core schedule (builders 0.30%, core cap 0.40%) by hand."
        : bps > GULLY_CORE_FEES.capBps
        ? `${bps} bps is above the 0.40% (40 bps) cap Gully Core documents for builders. Gully's own surfaces (kre8) use their own schedule, for example 1% (100 bps) on trades.`
        : bps === GULLY_CORE_FEES.builderBps
        ? "30 bps matches the documented 0.30% builder fee."
        : `${bps} bps is within the 40 bps cap; the documented builder fee is 30 bps.`;
    add({ severity: bps !== null && bps > GULLY_CORE_FEES.capBps ? "look-closely" : "attention", area: "fees", contract: name, title: `${p ? "Fee value changed" : "New fee value"}: ${v.name}${p ? ` ${pv} to ${nv}` : ` = ${nv}`}`, detail: ruleNote });
  }
  const setter = (c: ContractInfo) => new Set(c.functions.filter((f) => /^set\w*(fee|tax|bps)/i.test(f.name)).map((f) => f.name));
  const so = setter(co);
  for (const s of setter(cn)) if (!so.has(s)) add({ severity: "attention", area: "fees", contract: name, title: `New fee setter ${s}`, detail: "Fees can now be changed after deployment. Check who can call it, any cap and any notice period (Gully Core uses a 7-day raise notice)." });
}

/** Render the report as one markdown comment body. Never says a change is safe. */
export function renderReport(r: DiffReport, opts: { title?: string; max?: number } = {}): string {
  const max = opts.max ?? 25;
  const lines: string[] = [`### ${opts.title ?? "Gully contract diff summary"}`, ""];
  if (r.findings.length === 0) lines.push("No interface, access, upgrade, storage, fee or funds changes were detected by this reader. That does not mean there are none: it reads source text, it does not compile or run it.");
  else {
    const label: Record<Severity, string> = { "look-closely": "Look closely", attention: "Worth a check", info: "Note" };
    for (const f of r.findings.slice(0, max)) lines.push(`- **${label[f.severity]}** (${f.area}, \`${f.contract}\`): ${f.title}. ${f.detail}`);
    if (r.findings.length > max) lines.push(`- ...and ${r.findings.length - max} more.`);
  }
  if (r.contractsAdded.length) lines.push("", `New contracts: ${r.contractsAdded.map((c) => "`" + c + "`").join(", ")}`);
  if (r.warnings.length) lines.push("", `Could not read: ${[...new Set(r.warnings)].slice(0, 5).join(" ")}`);
  lines.push("", "_Information only. This is not an audit and does not approve or block the change. Review the code and run your tests._");
  return lines.join("\n");
}
