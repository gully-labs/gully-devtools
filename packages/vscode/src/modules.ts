import { MODULES, type AirdropCheck, type ModuleId } from "@gullylabs/devtools-checks";

/** Editor-side helpers with no `vscode` import (unit tested). */
export function moduleSetting(v: unknown): ModuleId[] {
  if (!Array.isArray(v) || v.length === 0) return [...MODULES];
  const ok = v.filter((x): x is ModuleId => (MODULES as readonly string[]).includes(String(x)));
  return ok.length ? ok : [...MODULES];
}
/** 0 = Error, 1 = Warning, 2 = Information, 3 = Hint in the VS Code API. Findings are never errors: we never block. */
export function toDiagnosticSeverity(s: "info" | "attention" | "look-closely"): 1 | 2 {
  return s === "info" ? 2 : 1;
}
export function airdropReport(r: AirdropCheck): string {
  const lines = [`${r.recipients} recipients (${r.uniqueRecipients} unique), total ${r.totalBaseUnits} base units`, ""];
  for (const i of r.issues.slice(0, 100)) lines.push(`- line ${i.line}: ${i.message}`);
  lines.push("", r.ok ? "The list is well formed. Simulate the drop before you fund it." : "Fix the lines above first.");
  return lines.join("\n");
}
export function batchReport(r: { ok: boolean; issues: { severity: string; where: string; message: string }[]; txCount: number }): string {
  return [`${r.txCount} transaction(s)`, "", ...r.issues.map((i) => `- ${i.severity}: ${i.where}: ${i.message}`), "", r.ok ? "No blocking problems found in the file. Signers still review every call." : "Fix the lines above first."].join("\n");
}
