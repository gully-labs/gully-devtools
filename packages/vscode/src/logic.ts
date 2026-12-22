import { redactSecrets, GENERATED_CODE_LINE, parseSolidity, findAddresses, contextRoom, type AskInput } from "@gullylabs/devtools-core";

/**
 * Editor logic with no `vscode` import, so it can be unit tested. The extension only wires these to the editor.
 * Rule: nothing is sent until the person presses a send action; every send first shows `describeSend`.
 */
export interface Pending {
  question: string;
  context: { label: string; body: string }[];
}
export interface SendPreview {
  chars: number;
  labels: string[];
  removed: Record<string, number>;
  /** Text shown to the person before they confirm. */
  summary: string;
  input: AskInput;
}

/** Redact secrets, cap size, and describe exactly what will leave the machine. */
export function describeSend(p: Pending): SendPreview {
  const removed: Record<string, number> = {};
  const count = (r: Record<string, number>) => { for (const [k, v] of Object.entries(r)) removed[k] = (removed[k] ?? 0) + v; };
  const q = redactSecrets(p.question);
  count(q.removed);
  // The live API takes 2,000 characters in all, so a longer selection is cut here and the person is told before sending.
  let room = contextRoom({ question: q.text, context: p.context });
  let cut = false;
  const context = p.context.map((c) => {
    const r = redactSecrets(c.body);
    count(r.removed);
    const body = r.text.slice(0, room);
    if (body.length < r.text.length) cut = true;
    room -= body.length;
    return { label: c.label, body };
  });
  const chars = context.reduce((n, c) => n + c.body.length, 0) + q.text.length;
  const removedText = Object.keys(removed).length ? ` Removed before sending: ${Object.entries(removed).map(([k, v]) => `${v} ${k}`).join(", ")}.` : "";
  return {
    chars,
    labels: context.map((c) => c.label),
    removed,
    summary: `Send ${chars.toLocaleString("en-US")} characters${context.length ? ` from ${context.map((c) => c.label).join(", ")}` : ""} to Zayden?${cut ? " The selection is longer than Zayden takes, so only its first part goes." : ""}${removedText}`,
    input: { question: q.text, context },
  };
}

/** Find the function around a cursor line in Solidity text. Returns its source or null. */
export function functionAtLine(source: string, line: number): { name: string; text: string } | null {
  const lines = source.split("\n");
  const offsetOfLine = lines.slice(0, line).join("\n").length + (line > 0 ? 1 : 0);
  const p = parseSolidity(source);
  for (const c of p.contracts) {
    for (const f of c.functions) {
      const header = new RegExp(`function\\s+${f.name}\\s*\\(`).exec(source);
      if (!header) continue;
      const start = header.index;
      const bodyStart = source.indexOf("{", start);
      if (bodyStart === -1) continue;
      let d = 0;
      let end = bodyStart;
      for (; end < source.length; end++) {
        if (source[end] === "{") d++;
        else if (source[end] === "}" && --d === 0) break;
      }
      if (offsetOfLine >= start && offsetOfLine <= end) return { name: f.name, text: source.slice(start, end + 1) };
    }
  }
  return null;
}

export function forgeTestPrompt(fn: { name: string; text: string }, contractFile: string): Pending {
  return {
    question: `Write a Foundry test file for the function ${fn.name} in ${contractFile}. Use forge-std (Test, vm). Cover the happy path, each revert, access control and one fuzz test. Return only Solidity. ${GENERATED_CODE_LINE}`,
    context: [{ label: `${contractFile} :: ${fn.name}`, body: fn.text }],
  };
}

export function explainSelectionPrompt(text: string, file: string): Pending {
  return { question: "Explain this code for a developer: what it does, who can call it, what can go wrong. Say what you could not check.", context: [{ label: file, body: text }] };
}

/** Where addresses appear in a line, for the hover provider. */
export function addressAt(lineText: string, character: number): string | null {
  for (const a of findAddresses(lineText)) {
    const i = lineText.indexOf(a);
    if (character >= i && character <= i + a.length) return a;
  }
  return null;
}
