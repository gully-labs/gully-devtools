import type { Finding, ModuleId, Severity, SourceFile } from "./types";

export const lineAt = (text: string, index: number) => text.slice(0, index).split("\n").length;

export function mk(module: ModuleId, rule: string, severity: Severity, f: SourceFile, index: number | null, title: string, detail: string): Finding {
  return { module, rule, severity, path: f.path, line: index === null ? 0 : lineAt(f.text, index), title, detail };
}

export const ext = (p: string) => (/\.([A-Za-z0-9]+)$/.exec(p)?.[1] ?? "").toLowerCase();
export const isSol = (p: string) => ext(p) === "sol";
export const isCode = (p: string) => ["ts", "tsx", "js", "jsx", "mjs", "cjs", "vue", "svelte", "py", "go", "rs", "kt", "swift", "cs", "java", "php", "rb"].includes(ext(p));
export const isWeb = (p: string) => ["html", "htm", "ts", "tsx", "js", "jsx", "mjs", "vue", "svelte", "php", "liquid", "njk", "astro", "mdx"].includes(ext(p));
export const isTest = (p: string) => /(^|\/)(test|tests|__tests__|fixtures?|examples?|docs?)\//i.test(p) || /\.(test|spec)\./.test(p);

/** Remove line and block comments from code-like text, keeping line numbers. */
export function stripCodeComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, p1) => p1 + " ".repeat(m.length - p1.length));
}

export const ALLOW_MARK = /gully-allow/;
/** A line with `gully-allow` (any comment style) is skipped by every rule. */
export function lineIsAllowed(text: string, index: number): boolean {
  const s = text.lastIndexOf("\n", index) + 1;
  const e = text.indexOf("\n", index);
  return ALLOW_MARK.test(text.slice(s, e === -1 ? undefined : e));
}
