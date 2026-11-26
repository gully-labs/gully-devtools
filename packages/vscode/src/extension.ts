import * as vscode from "vscode";
import {
  ask, AskError, defaultClient, explain, getBalance, startDeviceLogin, pollDeviceLogin, checkCoreIntegration, detectWorkspace, unwrap, INFO_ONLY_LINE,
  type AskTurn, type TokenStore, type Tokens,
} from "@gullylabs/devtools-core";
import { MODULES, MODULE_INFO, SNIPPETS as PRODUCT_SNIPPETS, runChecks, checkAirdropCsv, validateSafeBatch, type ModuleId, type Finding } from "@gullylabs/devtools-checks";
import { moduleSetting, toDiagnosticSeverity, airdropReport, batchReport } from "./modules";
import { describeSend, explainSelectionPrompt, forgeTestPrompt, functionAtLine, addressAt, SNIPPETS, statusText, type Pending } from "./logic";

/** Tokens live in the editor's SecretStorage (OS keychain). Never in settings, logs or workspace files. */
class SecretTokenStore implements TokenStore {
  constructor(private s: vscode.SecretStorage) {}
  async load() {
    const v = await this.s.get("gully.tokens");
    return v ? (JSON.parse(v) as Tokens) : null;
  }
  async save(t: Tokens) {
    await this.s.store("gully.tokens", JSON.stringify(t));
  }
  async clear() {
    await this.s.delete("gully.tokens");
  }
}

export function activate(ctx: vscode.ExtensionContext) {
  const store = new SecretTokenStore(ctx.secrets);
  const out = vscode.window.createOutputChannel("Gully");
  const cfg = () => vscode.workspace.getConfiguration("gully");
  const history: AskTurn[] = [];
  const diags = vscode.languages.createDiagnosticCollection("gully");
  const publish = (findings: Finding[]) => {
    diags.clear();
    const by = new Map<string, vscode.Diagnostic[]>();
    for (const f of findings) {
      const line = Math.max(0, f.line - 1);
      const d = new vscode.Diagnostic(new vscode.Range(line, 0, line, 200), `${f.title}. ${f.detail}`, toDiagnosticSeverity(f.severity));
      d.source = "Gully " + f.module;
      d.code = f.rule;
      (by.get(f.path) ?? by.set(f.path, []).get(f.path)!).push(d);
    }
    for (const [p, ds] of by) for (const w of vscode.workspace.workspaceFolders ?? []) diags.set(vscode.Uri.joinPath(w.uri, p), ds);
  };
  let credits: number | null = null;
  let signedIn = false;

  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 50);
  status.command = "gully.openChat";
  const refreshStatus = async () => {
    const t = await store.load();
    signedIn = !!t && t.expiresAt > Date.now();
    if (signedIn) {
      try {
        credits = (await getBalance(t!.accessToken)).usd;
      } catch {
        credits = null;
      }
    } else credits = null;
    status.text = `$(account) ${statusText(credits, signedIn)}`;
    status.tooltip = signedIn ? "Gully Dev Copilot (Zayden): your credits. Click to open the chat." : "Sign in with Gully ID to use Gully Dev Copilot (Zayden).";
    status.show();
  };

  const client = () => defaultClient({ offline: cfg().get<boolean>("offline", false) });
  const askOptions = async () => ({ token: (await store.load())?.accessToken });

  /** The one place text leaves the machine: preview, explicit confirm, then send. */
  async function confirmAndAsk(p: Pending): Promise<string | undefined> {
    const prev = describeSend(p);
    const pick = await vscode.window.showInformationMessage(prev.summary, { modal: true, detail: "Only what is listed is sent. Gully AI explanations are information, not an audit." }, "Send");
    if (pick !== "Send") return undefined;
    try {
      const r = await ask({ ...prev.input, history }, await askOptions());
      history.push({ role: "user", content: prev.input.question.slice(0, 600) }, { role: "assistant", content: r.answer.slice(0, 600) });
      return r.answer + (r.citations.length ? "\n\nSources:\n" + r.citations.map((c) => `[${c.n}] ${c.title} ${c.url}`).join("\n") : "") + `\n\n${r.footer}`;
    } catch (e) {
      const m = e instanceof AskError ? `${e.message}${e.hint ? " " + e.hint : ""}` : "Something went wrong.";
      vscode.window.showWarningMessage(`Gully: ${m}`);
      return undefined;
    }
  }
  const show = async (title: string, md: string) => {
    const doc = await vscode.workspace.openTextDocument({ language: "markdown", content: `# ${title}\n\n${md}\n` });
    await vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.Beside });
  };
  const selection = () => {
    const ed = vscode.window.activeTextEditor;
    if (!ed) return null;
    const text = ed.document.getText(ed.selection.isEmpty ? undefined : ed.selection);
    return { ed, text, file: vscode.workspace.asRelativePath(ed.document.uri) };
  };

  // --- chat view ---
  const chat = new ChatView(ctx, async (question, includeSelection) => {
    const s = includeSelection ? selection() : null;
    const p: Pending = { question, context: s && s.text.trim() ? [{ label: s.file + (s.ed.selection.isEmpty ? " (whole file)" : " (selection)"), body: s.text }] : [] };
    return confirmAndAsk(p);
  }, () => selection());

  ctx.subscriptions.push(
    out, status,
    vscode.window.registerWebviewViewProvider("gully.chat", chat),
    vscode.commands.registerCommand("gully.openChat", () => vscode.commands.executeCommand("gully.chat.focus")),
    vscode.commands.registerCommand("gully.explainSelection", async () => {
      const s = selection();
      if (!s || !s.text.trim()) return vscode.window.showInformationMessage("Select some code first.");
      const a = await confirmAndAsk(explainSelectionPrompt(s.text, s.file));
      if (a) await show("Gully: explanation", a);
    }),
    vscode.commands.registerCommand("gully.generateForgeTest", async () => {
      const s = selection();
      if (!s || s.ed.document.languageId !== "solidity") return vscode.window.showInformationMessage("Put the cursor inside a Solidity function.");
      const fn = functionAtLine(s.ed.document.getText(), s.ed.selection.active.line);
      if (!fn) return vscode.window.showInformationMessage("No function found at the cursor.");
      const a = await confirmAndAsk(forgeTestPrompt(fn, s.file));
      if (!a) return;
      const code = /```(?:solidity)?\n([\s\S]*?)```/.exec(a)?.[1] ?? a;
      const doc = await vscode.workspace.openTextDocument({ language: "solidity", content: `// Draft written by Gully Dev Copilot. Not audited: review it and run forge test.\n${code}\n` });
      await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside });
    }),
    vscode.commands.registerCommand("gully.explainAddress", async () => {
      const v = await vscode.window.showInputBox({ prompt: "Transaction hash or contract address", validateInput: (x) => (/^0x[0-9a-fA-F]{40}([0-9a-fA-F]{24})?$/.test(x.trim()) ? undefined : "Paste a 0x address (42 characters) or a 0x transaction hash (66)") });
      if (!v) return;
      const r = await explain(v.trim(), await client(), { chainId: cfg().get<number>("chainId", 485590) });
      await show(r.facts.title, r.facts.lines.map((l) => (l.startsWith("  ") ? `- ${l.trim()}` : l)).join("\n") + `\n\n${INFO_ONLY_LINE}`);
    }),
    vscode.commands.registerCommand("gully.checkIntegration", async () => {
      const files = await vscode.workspace.findFiles("**/*.{ts,tsx,js,sol}", "**/{node_modules,dist,out,lib}/**", 200);
      const pkgs = await vscode.workspace.findFiles("package.json", "**/node_modules/**", 1);
      const pj = pkgs[0] ? Buffer.from(await vscode.workspace.fs.readFile(pkgs[0])).toString("utf8") : undefined;
      let text = "";
      for (const f of files.slice(0, 120)) text += Buffer.from(await vscode.workspace.fs.readFile(f)).toString("utf8").slice(0, 20_000) + "\n"; // read locally, never sent
      const r = checkCoreIntegration(pj, text);
      const ws = detectWorkspace({ files: files.map((f) => vscode.workspace.asRelativePath(f)), packageJson: pj });
      await show("Gully Core integration check (local, nothing sent)", [`Project: ${ws.frameworks.join(", ") || "unknown"}`, "", ...r.items.map((i) => `- ${i.status === "ok" ? "OK" : i.status === "missing" ? "Missing" : "Check"}: ${i.label}${i.hint ? `. ${i.hint}` : ""}`)].join("\n"));
    }),
    vscode.commands.registerCommand("gully.insertSnippet", async () => {
      const mods = moduleSetting(cfg().get<string[]>("modules"));
      const pick = await vscode.window.showQuickPick(
        PRODUCT_SNIPPETS.filter((x) => x.module === "kre8" || mods.includes(x.module as ModuleId)).map((x) => ({ label: x.label, description: x.module, detail: x.note, body: x.body })),
        { placeHolder: "Insert a Gully integration snippet" },
      );
      const ed = vscode.window.activeTextEditor;
      if (pick && ed) await ed.edit((b) => b.insert(ed.selection.active, pick.body));
    }),
    vscode.commands.registerCommand("gully.runChecks", async () => {
      const mods = moduleSetting(cfg().get<string[]>("modules"));
      const found = await vscode.workspace.findFiles("**/*.{sol,ts,tsx,js,jsx,mjs,json,html,vue,py,php}", "**/{node_modules,dist,out,lib,build,.git}/**", 1500);
      const files = [];
      for (const u of found) {
        const text = Buffer.from(await vscode.workspace.fs.readFile(u)).toString("utf8"); // read locally, never sent
        if (text.length <= 400_000) files.push({ path: vscode.workspace.asRelativePath(u), text });
      }
      const findings = runChecks(files, { modules: mods });
      publish(findings);
      vscode.window.showInformationMessage(`Gully checks (local, nothing sent): ${findings.length} finding(s). See the Problems panel.`);
    }),
    vscode.commands.registerCommand("gully.checkAirdropCsv", async () => {
      const ed = vscode.window.activeTextEditor;
      if (!ed) return vscode.window.showInformationMessage("Open the airdrop CSV first.");
      await show("Airdrop list check (local, nothing sent)", airdropReport(checkAirdropCsv(ed.document.getText())));
    }),
    vscode.commands.registerCommand("gully.validateSafeBatch", async () => {
      const ed = vscode.window.activeTextEditor;
      if (!ed) return vscode.window.showInformationMessage("Open the Transaction Builder JSON first.");
      await show("Gully Multisig batch check (local, nothing sent)", batchReport(validateSafeBatch(ed.document.getText())));
    }),
    vscode.commands.registerCommand("gully.explainModules", () => show("What each Gully module does", MODULES.map((m) => `### ${MODULE_INFO[m].name}\n${MODULE_INFO[m].does}\n\n**Never:** ${MODULE_INFO[m].never}`).join("\n\n"))),
    vscode.commands.registerCommand("gully.signIn", async () => {
      try {
        const start = await startDeviceLogin();
        const open = await vscode.window.showInformationMessage(`Gully ID: confirm the code ${start.userCode} in your browser.`, { modal: true }, "Open Gully ID");
        if (open !== "Open Gully ID") return;
        await vscode.env.openExternal(vscode.Uri.parse(start.verificationUriComplete ?? start.verificationUri));
        const tokens = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Waiting for Gully ID..." }, () => pollDeviceLogin(start));
        await store.save(tokens);
        await refreshStatus();
        vscode.window.showInformationMessage("Signed in with Gully ID.");
      } catch (e) {
        vscode.window.showWarningMessage(`Gully sign-in: ${(e as Error).message}`);
      }
    }),
    vscode.commands.registerCommand("gully.signOut", async () => {
      await store.clear();
      await refreshStatus();
    }),
    vscode.commands.registerCommand("gully.toggleHover", async () => {
      const on = !cfg().get<boolean>("hover.enabled", false);
      await cfg().update("hover.enabled", on, vscode.ConfigurationTarget.Global);
      vscode.window.showInformationMessage(on ? "Address hover is on: hovering a 0x address sends only that address to Gully read services." : "Address hover is off.");
    }),
    vscode.languages.registerHoverProvider({ scheme: "file" }, {
      async provideHover(doc, pos) {
        if (!cfg().get<boolean>("hover.enabled", false)) return;
        const a = addressAt(doc.lineAt(pos.line).text, pos.character);
        if (!a) return;
        const c = await client();
        const env = await c.call("get_token", { chainId: cfg().get<number>("chainId", 485590), address: a });
        if (!env.ok) return new vscode.Hover(new vscode.MarkdownString(`\`${a}\`: no token facts available.`));
        const t = unwrap(env) as any;
        const md = new vscode.MarkdownString(`**${t.name ?? "Token"} (${t.symbol ?? "?"})**  \n${t.price ?? "unpriced"} · ${t.marketCap ?? ""} · liquidity ${t.liquidity ?? "?"}${t.thin ? " · Thin" : ""}  \n_Read only. Information, not advice._`);
        return new vscode.Hover(md);
      },
    }),
    diags,
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (!cfg().get<boolean>("checks.onSave", true) || doc.uri.scheme !== "file") return;
      const rel = vscode.workspace.asRelativePath(doc.uri);
      const found = runChecks([{ path: rel, text: doc.getText() }], { modules: moduleSetting(cfg().get<string[]>("modules")) });
      diags.set(doc.uri, found.map((f) => {
        const line = Math.max(0, f.line - 1);
        const d = new vscode.Diagnostic(new vscode.Range(line, 0, line, 200), `${f.title}. ${f.detail}`, toDiagnosticSeverity(f.severity));
        d.source = "Gully " + f.module;
        d.code = f.rule;
        return d;
      }));
    }),
    vscode.workspace.onDidChangeConfiguration((e) => e.affectsConfiguration("gully") && void refreshStatus()),
  );
  void refreshStatus();
  out.appendLine("Gully Dev Copilot ready: Zayden, the Gully AI assistant. Nothing is sent until you press Send.");
}
export function deactivate() {}

/** Sidebar chat. Plain webview, no remote scripts, strict CSP. */
class ChatView implements vscode.WebviewViewProvider {
  constructor(
    private ctx: vscode.ExtensionContext,
    private send: (q: string, includeSelection: boolean) => Promise<string | undefined>,
    private sel: () => { text: string; file: string } | null,
  ) {}
  resolveWebviewView(view: vscode.WebviewView) {
    const media = vscode.Uri.joinPath(this.ctx.extensionUri, "media");
    view.webview.options = { enableScripts: true, localResourceRoots: [media] };
    const nonce = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const u = (f: string) => view.webview.asWebviewUri(vscode.Uri.joinPath(media, f));
    view.webview.html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${view.webview.cspSource}; style-src ${view.webview.cspSource}; script-src 'nonce-${nonce}';"><link rel="stylesheet" href="${u("chat.css")}"></head><body><div id="app" data-owl="${u("owl-laptop.png")}"></div><script nonce="${nonce}" src="${u("chat.js")}"></script></body></html>`;
    view.webview.onDidReceiveMessage(async (m) => {
      if (m.type === "selection") view.webview.postMessage({ type: "selection", info: this.sel() ? { file: this.sel()!.file, chars: this.sel()!.text.length } : null });
      if (m.type === "send" && typeof m.question === "string") {
        view.webview.postMessage({ type: "busy" });
        const a = await this.send(m.question.slice(0, 4000), m.includeSelection === true);
        view.webview.postMessage({ type: "answer", text: a ?? null });
      }
    });
  }
}
