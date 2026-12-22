/* Zayden Dev Copilot sidebar. All text is added with textContent: model answers are never parsed as HTML. */
(function () {
  const vscode = acquireVsCodeApi();
  const app = document.getElementById("app");
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const header = el("div", "hd");
  header.append(el("strong", null, "Zayden Dev Copilot"));
  const log = el("div", "log");
  const empty = el("div", "empty");
  const mark = (cls, src) => {
    const i = el("img", "mark " + cls);
    i.src = src;
    i.alt = "";
    return i;
  };
  empty.append(mark("on-dark", app.dataset.dark), mark("on-light", app.dataset.light), el("p", null, "Ask about the Gully Labs products, your code or a contract."), el("p", "hint", "Nothing is sent until you press Send. You will see exactly what goes."));
  log.append(empty);
  const ctxRow = el("label", "ctx");
  const cb = el("input");
  cb.type = "checkbox";
  const ctxText = el("span", null, "Include the selection or current file");
  ctxRow.append(cb, ctxText);
  const box = el("textarea");
  box.rows = 3;
  box.placeholder = "Ask a question";
  box.setAttribute("aria-label", "Question");
  const btn = el("button", "send", "Send");
  const foot = el("p", "foot", "Information only, not financial advice or an audit.");
  app.append(header, log, ctxRow, box, btn, foot);

  function add(role, text) {
    if (empty.parentNode) empty.remove();
    const m = el("div", "msg " + role);
    m.append(el("pre", null, text));
    log.append(m);
    log.scrollTop = log.scrollHeight;
  }
  function go() {
    const q = box.value.trim();
    if (!q) return;
    add("user", q);
    box.value = "";
    vscode.postMessage({ type: "send", question: q, includeSelection: cb.checked });
  }
  btn.addEventListener("click", go);
  box.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) go();
  });
  cb.addEventListener("change", () => vscode.postMessage({ type: "selection" }));
  window.addEventListener("message", (e) => {
    const m = e.data;
    if (m.type === "busy") {
      btn.disabled = true;
      btn.textContent = "Waiting...";
    }
    if (m.type === "answer") {
      btn.disabled = false;
      btn.textContent = "Send";
      add("bot", m.text || "Not sent, or Zayden could not answer. Try again.");
    }
    if (m.type === "selection") ctxText.textContent = m.info ? "Include " + m.info.file + " (" + m.info.chars.toLocaleString() + " characters)" : "Nothing selected";
  });
})();
