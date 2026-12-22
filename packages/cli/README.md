# gully: the command line

Ask Zayden, explain a transaction, address, token or call data in plain words, and run the Gully Labs product checks on your own files. Reads only: it never signs or sends a transaction. Node 20 or newer. Not on npm yet.

```sh
node out/gully.js --help
gully ai explain 0x<transaction hash>
gully ai explain 0x<address> --chain 8453
gully token 0x<token address>
gully chain
gully docs "launch a token"
gully check .
```

Base (8453) is the default chain. `--json` for scripts, `--offline` for sample data. Telemetry is off. Information only, not an audit. MIT.
