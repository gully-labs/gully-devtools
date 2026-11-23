import fs from "node:fs";
import path from "node:path";
import type { SourceFile } from "./types";

const SKIP_DIR = new Set(["node_modules", ".git", "dist", "build", "out", "target", "vendor", "coverage", ".next", "lib"]);

/** Node-only: read text files under a folder (bounded). Never follows symlinks, never reads outside the folder. */
export function collectFiles(root: string, opts: { maxFiles?: number; maxBytes?: number } = {}): SourceFile[] {
  const maxFiles = opts.maxFiles ?? 3000;
  const maxBytes = opts.maxBytes ?? 400_000;
  const out: SourceFile[] = [];
  const base = path.resolve(root);
  const walk = (dir: string) => {
    if (out.length >= maxFiles) return;
    let ents: fs.Dirent[];
    try {
      ents = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of ents) {
      if (out.length >= maxFiles) return;
      const p = path.join(dir, e.name);
      if (e.isSymbolicLink()) continue;
      if (e.isDirectory()) {
        if (!SKIP_DIR.has(e.name)) walk(p);
      } else if (e.isFile()) {
        try {
          if (fs.statSync(p).size > maxBytes) continue;
          out.push({ path: path.relative(base, p).split(path.sep).join("/"), text: fs.readFileSync(p, "utf8") });
        } catch {
          /* unreadable file */
        }
      }
    }
  };
  if (fs.statSync(base).isFile()) return [{ path: path.basename(base), text: fs.readFileSync(base, "utf8") }];
  walk(base);
  return out;
}
