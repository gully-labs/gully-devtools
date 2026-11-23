// Bundles the desktop UI (browser build) into packages/desktop/ui/app.js.
import { build } from "esbuild";
await build({ entryPoints: ["packages/desktop/ui/app.ts"], bundle: true, outfile: "packages/desktop/ui/app.js", platform: "browser", format: "iife", target: "es2022", minify: true, logLevel: "warning" });
console.log("desktop ui bundled");
