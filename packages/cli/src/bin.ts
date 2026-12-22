#!/usr/bin/env node
import { run, realIO } from "./main";

run(process.argv.slice(2), realIO).then((code) => process.stdout.write("", () => process.exit(code)));
