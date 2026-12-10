// Markdown editor enhancer: adds a formatting toolbar and an Edit/Preview
// switch (or a live side-by-side preview) around an existing <textarea>.
// The textarea stays the source of truth, so existing code that reads or
// writes `textarea.value` keeps working. Call `editor.refresh()` after setting
// `textarea.value` programmatically.

function createMarkdownEditor(textarea, options = {}) {
  const split = options.split === true;

  const wrapper = document.createElement("div");
  wrapper.className = "md-editor" + (split ? " md-editor-split" : "");

  const toolbar = document.createElement("div");
  toolbar.className = "md-toolbar";

  const body = document.createElement("div");
  body.className = "md-body";

  const preview = document.createElement("div");
  preview.className = "md-preview";

  let mode = "edit";
  const toolButtons = [];

  /* ---------- text helpers ---------- */
  function replaceRange(start, end, text, selStart, selEnd) {
    textarea.focus();
    textarea.setSelectionRange(start, end);
    const command = text === "" ? "delete" : "insertText";
    // execCommand keeps the native undo stack; fall back to setRangeText.
    const ok = document.execCommand(command, false, text === "" ? undefined : text);
    if (!ok) {
      textarea.setRangeText(text, start, end, "end");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }
    textarea.setSelectionRange(selStart, selEnd);
  }

  function wrapSelection(prefix, suffix, placeholder) {
    const { selectionStart: s, selectionEnd: e, value } = textarea;
    const selected = value.slice(s, e);
    const minLen = prefix.length + suffix.length;

    if (
      selected.length >= minLen &&
      selected.startsWith(prefix) &&
      selected.endsWith(suffix)
    ) {
      const inner = selected.slice(prefix.length, selected.length - suffix.length);
      replaceRange(s, e, inner, s, s + inner.length);
      return;
    }

    const text = selected || placeholder;
    const wrapped = prefix + text + suffix;
    replaceRange(s, e, wrapped, s + prefix.length, s + prefix.length + text.length);
  }

  function insertLink() {
    const { selectionStart: s, selectionEnd: e, value } = textarea;
    const selected = value.slice(s, e);
    const label = selected || "link text";
    const url = /^https?:\/\/\S+$/i.test(selected) ? selected : "https://";
    const text = /^https?:\/\/\S+$/i.test(selected)
      ? `[link text](${selected})`
      : `[${label}](${url})`;

    if (/^https?:\/\/\S+$/i.test(selected)) {
      replaceRange(s, e, text, s + 1, s + 1 + "link text".length);
    } else {
      const urlStart = s + label.length + 3;
      replaceRange(s, e, text, urlStart, urlStart + url.length);
    }
  }

  function toggleList(ordered) {
    const { selectionStart: s, selectionEnd: e, value } = textarea;
    const lineStart = s === 0 ? 0 : value.lastIndexOf("\n", s - 1) + 1;
    let lineEnd = e > s && value[e - 1] === "\n" ? e - 1 : value.indexOf("\n", e);
    if (lineEnd === -1) lineEnd = value.length;

    const lines = value.slice(lineStart, lineEnd).split("\n");
    const marker = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*•]\s+/;
    const anyMarker = /^\s*([-*•]|\d+[.)])\s+/;
    const allListed = lines.every((l) => !l.trim() || marker.test(l));

    let n = 1;
    const out = lines.map((line) => {
      if (!line.trim()) return line;
      if (allListed) return line.replace(marker, "");
      const bare = line.replace(anyMarker, "");
      return ordered ? `${n++}. ${bare}` : `- ${bare}`;
    });

    const text = out.join("\n");
    replaceRange(lineStart, lineEnd, text, lineStart, lineStart + text.length);
  }

  /* ---------- toolbar ---------- */
  const tools = [
    { label: "B", title: "Bold (Ctrl/Cmd+B)", className: "md-tool-bold", run: () => wrapSelection("**", "**", "bold text") },
    { label: "I", title: "Italic (Ctrl/Cmd+I)", className: "md-tool-italic", run: () => wrapSelection("*", "*", "italic text") },
    { label: "Link", title: "Link (Ctrl/Cmd+K)", className: "", run: insertLink },
    { label: "•", title: "Bulleted list", className: "", run: () => toggleList(false) },
    { label: "1.", title: "Numbered list", className: "", run: () => toggleList(true) },
  ];

  const toolGroup = document.createElement("div");
  toolGroup.className = "md-tool-group";
  tools.forEach((tool) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `md-tool ${tool.className}`.trim();
    button.textContent = tool.label;
    button.title = tool.title;
    button.setAttribute("aria-label", tool.title);
    // Keep focus/selection in the textarea when clicking the toolbar.
    button.addEventListener("mousedown", (e) => e.preventDefault());
    button.addEventListener("click", () => {
      if (mode !== "edit") return;
      tool.run();
    });
    toolGroup.appendChild(button);
    toolButtons.push(button);
  });
  toolbar.appendChild(toolGroup);

  let editTab = null;
  let previewTab = null;
  if (!split) {
    const tabs = document.createElement("div");
    tabs.className = "md-tabs";
    editTab = document.createElement("button");
    previewTab = document.createElement("button");
    [editTab, previewTab].forEach((tab, i) => {
      tab.type = "button";
      tab.className = "md-tab";
      tab.textContent = i === 0 ? "Edit" : "Preview";
      tabs.appendChild(tab);
    });
    editTab.addEventListener("click", () => setMode("edit"));
    previewTab.addEventListener("click", () => setMode("preview"));
    if (typeof options.onExpand === "function") {
      const expand = document.createElement("button");
      expand.type = "button";
      expand.className = "md-tab md-expand";
      expand.title = "Open full editor";
      expand.setAttribute("aria-label", "Open full editor");
      expand.appendChild(renderIcon(Icons.expand));
      expand.addEventListener("click", options.onExpand);
      tabs.appendChild(expand);
    }
    toolbar.appendChild(tabs);
  }

  /* ---------- preview ---------- */
  function renderPreview() {
    const html = Markdown.toHtml(textarea.value);
    preview.innerHTML = html || '<p class="md-preview-empty">Nothing to preview yet.</p>';
  }

  function setMode(next) {
    if (split) return;
    mode = next;
    const isPreview = next === "preview";
    textarea.classList.toggle("hidden", isPreview);
    preview.classList.toggle("hidden", !isPreview);
    editTab.classList.toggle("is-active", !isPreview);
    previewTab.classList.toggle("is-active", isPreview);
    toolButtons.forEach((b) => (b.disabled = isPreview));
    if (isPreview) renderPreview();
  }

  /* ---------- keyboard ---------- */
  textarea.addEventListener("keydown", (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.shiftKey && !e.altKey) {
      const key = e.key.toLowerCase();
      if (key === "b") { e.preventDefault(); tools[0].run(); return; }
      if (key === "i") { e.preventDefault(); tools[1].run(); return; }
      if (key === "k") { e.preventDefault(); tools[2].run(); return; }
    }

    // Continue (or end) a list when pressing Enter.
    if (e.key === "Enter" && !e.shiftKey && !mod && !e.altKey && !e.isComposing) {
      const { selectionStart: s, selectionEnd: end, value } = textarea;
      if (s !== end) return;
      const lineStart = s === 0 ? 0 : value.lastIndexOf("\n", s - 1) + 1;
      const line = value.slice(lineStart, s);
      const ul = line.match(/^(\s*)([-*•])\s+(.*)$/);
      const ol = line.match(/^(\s*)(\d+)([.)])\s+(.*)$/);
      const match = ul || ol;
      if (!match) return;

      e.preventDefault();
      const content = ul ? ul[3] : ol[4];
      if (!content.trim()) {
        replaceRange(lineStart, s, "", lineStart, lineStart);
        return;
      }
      const next = ul ? `${ul[1]}${ul[2]} ` : `${ol[1]}${Number(ol[2]) + 1}${ol[3]} `;
      const insert = "\n" + next;
      replaceRange(s, s, insert, s + insert.length, s + insert.length);
    }
  });

  // Pasting formatted text (Gmail, web pages, docs) keeps bold, links and lists
  // by converting it to Markdown. Unformatted text pastes as usual.
  const FORMATTED_HTML = /<(strong|b|em|i|a|ul|ol|li|h[1-6])[\s>]|font-weight|font-style/i;
  textarea.addEventListener("paste", (e) => {
    const html = e.clipboardData && e.clipboardData.getData("text/html");
    if (!html || !FORMATTED_HTML.test(html)) return;
    const markdown = Markdown.fromHtml(html);
    if (!markdown) return;
    e.preventDefault();
    const { selectionStart: s, selectionEnd: end } = textarea;
    replaceRange(s, end, markdown, s + markdown.length, s + markdown.length);
  });

  textarea.addEventListener("input", () => {
    if (split) renderPreview();
  });

  /* ---------- assemble ---------- */
  textarea.parentNode.insertBefore(wrapper, textarea);
  wrapper.appendChild(toolbar);
  wrapper.appendChild(body);
  body.appendChild(textarea);
  body.appendChild(preview);

  if (split) {
    renderPreview();
  } else {
    setMode("edit");
  }

  return {
    refresh() {
      if (split || mode === "preview") renderPreview();
    },
    setMode,
  };
}
