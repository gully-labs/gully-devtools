import * as vscode from "vscode";
import { ask, AskError, ApiError, createClient, explain, tokenLines, describeSolidity, checkCoreIntegration, detectWorkspace, INFO_ONLY_LINE, DEFAULT_CHAIN, type AskTurn } from "@gullylabs/devtools-core";
import { MODULES, MODULE_INFO, SNIPPETS as PRODUCT_SNIPPETS, runChecks, checkAirdropCsv, validateSafeBatch, type ModuleId, type Finding } from "@gullylabs/devtools-checks";
import { moduleSetting, toDiagnosticSeverity, airdropReport, batchReport } from "./modules";
import { describeSend, explainSelectionPrompt, forgeTestPrompt, functionAtLine, addressAt, type Pending } from "./logic";

const NO_ANSWER = "The free written answers on this network are used up or the writer is not answering. Ask on https://askzayden.xyz signed in, or try later.";

/** VS Code has no Solidity language of its own, so without another extension a .sol file opens as plain text. */
const isSolidity = (d: vscode.TextDocument) => d.languageId === "solidity" || d.fileName.toLowerCase().endsWith(".sol");

export function activate(ctx: vscode.ExtensionContext) {
  const out = vscode.window.createOutputChannel("Zayden");
  const cfg = () => vscode.workspace.getConfiguration("zayden");
  const history: AskTurn[] = [];
  const diags = vscode.languages.createDiagnosticCollection("zayden");
  const publish = (findings: Finding[]) => {
    diags.clear();
    const by = new Map<string, vscode.Diagnostic[]>();
    for (const f of findings) {
      const line = Math.max(0, f.line - 1);
      const d = new vscode.Diagnostic(new vscode.Range(line, 0, line, 200), `${f.title}. ${f.detail}`, toDiagnosticSeverity(f.severity));
      d.source = "Zayden " + f.module;
      d.code = f.rule;
      (by.get(f.path) ?? by.set(f.path, []).get(f.path)!).push(d);
    }
    for (const [p, ds] of by) for (const w of vscode.workspace.workspaceFolders ?? []) diags.set(vscode.Uri.joinPath(w.uri, p), ds);
  };
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 50);
  status.command = "zayden.openChat";
  status.text = "$(comment-discussion) Zayden";
  status.tooltip = "Open Zayden Dev Copilot";
  status.show();

  const chainId = () => cfg().get<number>("chainId", DEFAULT_CHAIN);
  const client = () => createClient({ offline: cfg().get<boolean>("offline", false) });

  /** The one place text leaves the machine: preview, explicit confirm, then send. */
  async function confirmAndAsk(p: Pending): Promise<{ text: string; written: boolean } | undefined> {
    const prev = describeSend(p);
    const pick = await vscode.window.showInformationMessage(prev.summary + (history.length ? " The last messages of this chat go with it." : ""), { modal: true, detail: "Only what is listed is sent. Zayden's explanations are information, not an audit." }, "Send");
    if (pick !== "Send") return undefined;
    try {
      const r = await ask({ ...prev.input, history });
      if (r.written) history.push({ role: "user", content: p.question.slice(0, 600) }, { role: "assistant", content: r.answer.slice(0, 600) });
      return { written: r.written, text: (r.note ? r.note + "\n\n" : "") + r.answer + (r.citations.length ? "\n\nSources:\n" + r.citations.map((c) => `[${c.n}] ${c.title} ${c.url}`).join("\n") : "") + `\n\n${r.footer}` };
    } catch (e) {
      const m = e instanceof AskError ? `${e.message}${e.hint ? " " + e.hint : ""}` : "Something went wrong.";
      vscode.window.showWarningMessage(`Zayden: ${m}`);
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
    return (await confirmAndAsk(p))?.text;
  }, () => selection());

  ctx.subscriptions.push(
    out, status,
    vscode.window.registerWebviewViewProvider("zayden.chat", chat),
    vscode.commands.registerCommand("zayden.openChat", () => vscode.commands.executeCommand("zayden.chat.focus")),
    vscode.commands.registerCommand("zayden.explainSelection", async () => {
      const s = selection();
      if (!s || !s.text.trim()) return vscode.window.showInformationMessage("Select some code first.");
      const a = await confirmAndAsk(explainSelectionPrompt(s.text, s.file));
      if (!a) return;
      // Doc sections do not explain this code, so without a written answer the person gets what this computer can read from it.
      const local = isSolidity(s.ed.document) ? describeSolidity(s.text).lines : [];
      const facts = local.length ? `\n\n## Read on this computer\n\n${local.map((l) => `- ${l.trim()}`).join("\n")}` : "";
      await show("Zayden: explanation", (a.written ? a.text : `Zayden could not write an explanation. ${NO_ANSWER}`) + facts);
    }),
    vscode.commands.registerCommand("zayden.generateForgeTest", async () => {
      const s = selection();
      if (!s || !isSolidity(s.ed.document)) return vscode.window.showInformationMessage("Put the cursor inside a Solidity function.");
      const fn = functionAtLine(s.ed.document.getText(), s.ed.selection.active.line);
      if (!fn) return vscode.window.showInformationMessage("No function found at the cursor.");
      const a = await confirmAndAsk(forgeTestPrompt(fn, s.file));
      if (!a) return;
      if (!a.written) return vscode.window.showWarningMessage(`Zayden could not draft the test. ${NO_ANSWER}`);
      const code = /```(?:solidity)?\n([\s\S]*?)```/.exec(a.text)?.[1];
      if (!code) return show("Zayden: test draft", a.text);
      const doc = await vscode.workspace.openTextDocument({ language: (await vscode.languages.getLanguages()).includes("solidity") ? "solidity" : "plaintext", content: `// Draft written by Zayden Dev Copilot. Not audited: review it and run forge test.\n${code}\n` });
      await vscode.window.showTextDocument(doc, { viewColumn: vscode.ViewColumn.Beside });
    }),
    vscode.commands.registerCommand("zayden.explainAddress", async () => {
      const v = (await vscode.window.showInputBox({ prompt: "Transaction hash, contract or token address", validateInput: (x) => (/^0x[0-9a-fA-F]{40}([0-9a-fA-F]{24})?$/.test(x.trim()) ? undefined : "Paste a 0x address (42 characters) or a 0x transaction hash (66)") }))?.trim();
      if (!v) return;
      try {
        const c = client();
        // a transaction is looked up on every chain Zayden reads; an address uses the chain in the settings
        const r = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Zayden is reading the chain" }, () => explain(v, c, v.length === 42 ? { chainId: chainId() } : {}));
        const md = r.lines.map((l) => (l.startsWith("  ") ? `- ${l.trim()}` : l)).join("\n");
        await show(r.title, `${r.source === "sample" ? "Sample data, not a live read.\n\n" : ""}${md}\n\n${r.data?.levelText ?? ""}\n\n${r.notes.join("\n\n")}\n\n${INFO_ONLY_LINE}`);
      } catch (e) {
        vscode.window.showWarningMessage(`Zayden: ${e instanceof ApiError ? `${e.message}${e.hint ? " " + e.hint : ""}` : "Something went wrong."}`);
      }
    }),
    vscode.commands.registerCommand("zayden.checkIntegration", async () => {
      const files = await vscode.workspace.findFiles("**/*.{ts,tsx,js,sol}", "**/{node_modules,dist,out,lib}/**", 200);
      const pkgs = await vscode.workspace.findFiles("package.json", "**/node_modules/**", 1);
      const pj = pkgs[0] ? Buffer.from(await vscode.workspace.fs.readFile(pkgs[0])).toString("utf8") : undefined;
      let text = "";
      for (const f of files.slice(0, 120)) text += Buffer.from(await vscode.workspace.fs.readFile(f)).toString("utf8").slice(0, 20_000) + "\n"; // read locally, never sent
      const r = checkCoreIntegration(pj, text);
      const ws = detectWorkspace({ files: files.map((f) => vscode.workspace.asRelativePath(f)), packageJson: pj });
      await show("Gully Core integration check (local, nothing sent)", [`Project: ${ws.frameworks.join(", ") || "unknown"}`, "", ...r.items.map((i) => `- ${i.status === "ok" ? "OK" : i.status === "missing" ? "Missing" : "Check"}: ${i.label}${i.hint ? `. ${i.hint}` : ""}`)].join("\n"));
    }),
    vscode.commands.registerCommand("zayden.insertSnippet", async () => {
      const mods = moduleSetting(cfg().get<string[]>("modules"));
      const pick = await vscode.window.showQuickPick(
        PRODUCT_SNIPPETS.filter((x) => x.module === "kre8" || mods.includes(x.module as ModuleId)).map((x) => ({ label: x.label, description: x.module, detail: x.note, body: x.body })),
        { placeHolder: "Insert an integration snippet" },
      );
      const ed = vscode.window.activeTextEditor;
      if (pick && ed) await ed.edit((b) => b.insert(ed.selection.active, pick.body));
    }),
    vscode.commands.registerCommand("zayden.runChecks", async () => {
      const mods = moduleSetting(cfg().get<string[]>("modules"));
      const found = await vscode.workspace.findFiles("**/*.{sol,ts,tsx,js,jsx,mjs,json,html,vue,py,php}", "**/{node_modules,dist,out,lib,build,.git}/**", 1500);
      const files = [];
      for (const u of found) {
        const text = Buffer.from(await vscode.workspace.fs.readFile(u)).toString("utf8"); // read locally, never sent
        if (text.length <= 400_000) files.push({ path: vscode.workspace.asRelativePath(u), text });
      }
      const findings = runChecks(files, { modules: mods });
      publish(findings);
      vscode.window.showInformationMessage(`Checks (local, nothing sent): ${findings.length} finding(s). See the Problems panel.`);
    }),
    vscode.commands.registerCommand("zayden.checkAirdropCsv", async () => {
      const ed = vscode.window.activeTextEditor;
      if (!ed) return vscode.window.showInformationMessage("Open the airdrop CSV first.");
      await show("Airdrop list check (local, nothing sent)", airdropReport(checkAirdropCsv(ed.document.getText())));
    }),
    vscode.commands.registerCommand("zayden.validateSafeBatch", async () => {
      const ed = vscode.window.activeTextEditor;
      if (!ed) return vscode.window.showInformationMessage("Open the Transaction Builder JSON first.");
      await show("Morion Safe batch check (local, nothing sent)", batchReport(validateSafeBatch(ed.document.getText())));
    }),
    vscode.commands.registerCommand("zayden.explainModules", () => show("What each product check does", MODULES.map((m) => `### ${MODULE_INFO[m].name}\n${MODULE_INFO[m].does}\n\n**Never:** ${MODULE_INFO[m].never}`).join("\n\n"))),
    vscode.commands.registerCommand("zayden.toggleHover", async () => {
      const on = !cfg().get<boolean>("hover.enabled", false);
      await cfg().update("hover.enabled", on, vscode.ConfigurationTarget.Global);
      vscode.window.showInformationMessage(on ? "Address hover is on: hovering a 0x address sends only that address to the Zayden API." : "Address hover is off.");
    }),
    vscode.languages.registerHoverProvider({ scheme: "file" }, {
      async provideHover(doc, pos) {
        if (!cfg().get<boolean>("hover.enabled", false)) return;
        const a = addressAt(doc.lineAt(pos.line).text, pos.character);
        if (!a) return;
        try {
          const lines = tokenLines(await client().token(chainId(), a));
          const md = new vscode.MarkdownString();
          for (const l of lines.slice(0, 4)) md.appendText(l + "\n"); // token names are untrusted: text, never markdown
          md.appendMarkdown("_Read only. Information, not advice._");
          return new vscode.Hover(md);
        } catch (e) {
          return new vscode.Hover(new vscode.MarkdownString().appendText(e instanceof ApiError ? e.message : "No token facts available."));
        }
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
        d.source = "Zayden " + f.module;
        d.code = f.rule;
        return d;
      }));
    }),
  );
  out.appendLine("Zayden Dev Copilot ready. Nothing is sent until you press Send.");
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
    view.webview.html = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${view.webview.cspSource}; style-src ${view.webview.cspSource}; script-src 'nonce-${nonce}';"><link rel="stylesheet" href="${u("chat.css")}"></head><body><div id="app" data-dark="${u("zayden-mark-on-dark.svg")}" data-light="${u("zayden-mark-on-light.svg")}"></div><script nonce="${nonce}" src="${u("chat.js")}"></script></body></html>`;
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
