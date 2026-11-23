// Bundles the Action into one self-contained file so it needs no npm install on the runner.
import { build } from "esbuild";
await build({ entryPoints: ["action/src.mjs"], bundle: true, outfile: "action/dist/index.js", platform: "node", format: "cjs", target: "node20", minify: false, logLevel: "warning" });
console.log("action bundled");
