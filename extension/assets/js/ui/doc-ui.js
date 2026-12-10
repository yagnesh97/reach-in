// Shared document UI: library panel, attachment picker, attachment field, downloads.
// Requires: DocStore, Icons/renderIcon, showToast.

function docEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function docIconButton(icon, label, className = "btn btn-icon") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.title = label;
  button.setAttribute("aria-label", label);
  button.appendChild(renderIcon(icon));
  return button;
}

function docBadge(name) {
  const ext = DocStore.getExtension(name);
  const kind = ["pdf", "doc", "docx", "txt"].includes(ext)
    ? ext === "docx" ? "doc" : ext
    : "img";
  return docEl("span", `doc-badge doc-badge-${kind}`, ext.toUpperCase().slice(0, 4));
}

/* ---------- downloads ---------- */
async function downloadDocument(id) {
  const file = await DocStore.getFile(id);
  if (!file) {
    showToast("File unavailable", "error");
    return false;
  }
  const url = URL.createObjectURL(file.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.meta.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

async function downloadDocuments(ids) {
  let count = 0;
  for (const id of ids) {
    if (await downloadDocument(id)) count++;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return count;
}

/* ---------- upload feedback ---------- */
async function uploadFilesWithFeedback(files) {
  if (!files || !files.length) return { added: [], errors: [] };
  const result = await DocStore.addFiles(files);
  if (result.added.length) {
    showToast(
      `${result.added.length} file${result.added.length === 1 ? "" : "s"} added`,
      "success"
    );
  }
  result.errors.slice(0, 3).forEach((e) => showToast(`${e.name}: ${e.error}`, "error"));
  if (result.errors.length > 3) {
    showToast(`${result.errors.length - 3} more files were skipped`, "error");
  }
  return result;
}

// Drag-and-drop area; clicking opens the file selector directly.
// onUploaded(result) receives { added, errors } after the files are stored.
function createDropzone(onUploaded) {
  const dropzone = docEl("div", "dropzone");
  dropzone.tabIndex = 0;
  dropzone.setAttribute("role", "button");

  const icon = docEl("div", "dropzone-icon");
  icon.appendChild(renderIcon(Icons.upload));
  dropzone.append(
    icon,
    docEl("div", "dropzone-title", "Drop files here or click to browse"),
    docEl(
      "div",
      "dropzone-hint",
      `PDF, DOCX, DOC, TXT, PNG, JPG · up to ${DocStore.formatBytes(DocStore.MAX_FILE_BYTES)} each`
    )
  );

  const upload = async (files) => {
    if (!files.length) return;
    const result = await uploadFilesWithFeedback(files);
    if (onUploaded) onUploaded(result);
  };

  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  input.accept = DocStore.ACCEPT;
  input.className = "hidden";
  input.addEventListener("change", () => {
    const files = Array.from(input.files || []);
    input.value = "";
    upload(files);
  });
  dropzone.appendChild(input);

  dropzone.addEventListener("click", (e) => {
    if (e.target !== input) input.click();
  });
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      input.click();
    }
  });
  ["dragenter", "dragover"].forEach((type) =>
    dropzone.addEventListener(type, (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    })
  );
  ["dragleave", "drop"].forEach((type) =>
    dropzone.addEventListener(type, (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
    })
  );
  dropzone.addEventListener("drop", (e) => upload(Array.from(e.dataTransfer?.files || [])));

  return dropzone;
}

/* ---------- library panel (Documents screen / tab) ---------- */
function createDocumentsPanel(container) {
  container.innerHTML = "";
  container.classList.add("documents-panel");

  const list = docEl("div", "document-list");
  const usage = docEl("div", "documents-usage");
  container.append(createDropzone(), list, usage);

  async function refresh() {
    const [docs, data] = await Promise.all([
      DocStore.list(),
      new Promise((r) => chrome.storage.local.get(["outreachTemplates"], r)),
    ]);
    const templates = data.outreachTemplates || [];
    list.innerHTML = "";

    if (!docs.length) {
      const empty = docEl("div", "documents-empty");
      empty.appendChild(docEl("p", "empty-state-title", "No documents yet"));
      empty.appendChild(
        docEl("p", "empty-state-subtitle", "Upload your resume or other files, then attach them to templates.")
      );
      list.appendChild(empty);
    }

    docs.forEach((doc) => {
      const usedIn = templates.filter((t) => (t.attachmentIds || []).includes(doc.id));
      const row = docEl("div", "document-row");
      row.appendChild(docBadge(doc.name));

      const info = docEl("div", "document-info");
      info.appendChild(docEl("div", "document-name", doc.name));
      info.lastChild.title = doc.name;
      info.appendChild(
        docEl(
          "div",
          "document-meta",
          `${DocStore.formatBytes(doc.size)} · ` +
            (usedIn.length
              ? `Used in ${usedIn.length} template${usedIn.length === 1 ? "" : "s"}`
              : "Not used yet")
        )
      );
      row.appendChild(info);

      const actions = docEl("div", "document-actions");
      const download = docIconButton(Icons.download, "Download");
      download.addEventListener("click", () => downloadDocument(doc.id));
      const rename = docIconButton(Icons.edit, "Rename");
      rename.addEventListener("click", async () => {
        const next = prompt("Rename document", doc.name);
        if (next === null) return;
        if (!(await DocStore.rename(doc.id, next))) {
          showToast("Could not rename", "error");
        }
      });
      const remove = docIconButton(Icons.delete, "Delete", "btn btn-icon btn-danger");
      remove.addEventListener("click", async () => {
        const message = usedIn.length
          ? `Delete "${doc.name}"?\n\nIt is used in: ${usedIn.map((t) => t.name).join(", ")}.\nIt will be removed from those templates too.`
          : `Delete "${doc.name}"?`;
        if (!confirm(message)) return;
        await DocStore.remove(doc.id);
        showToast("Document deleted", "success");
      });
      actions.append(download, rename, remove);
      row.appendChild(actions);
      list.appendChild(row);
    });

    const total = DocStore.sumBytes(docs);
    usage.innerHTML = "";
    const bar = docEl("div", "usage-bar");
    const fill = docEl("div", "usage-fill");
    fill.style.width = `${Math.min(100, (total / DocStore.MAX_TOTAL_BYTES) * 100)}%`;
    bar.appendChild(fill);
    usage.appendChild(bar);
    usage.appendChild(
      docEl(
        "div",
        "usage-text",
        `${DocStore.formatBytes(total)} of ${DocStore.formatBytes(DocStore.MAX_TOTAL_BYTES)} used · ${docs.length} file${docs.length === 1 ? "" : "s"}`
      )
    );
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && (changes[DocStore.META_KEY] || changes.outreachTemplates)) {
      refresh();
    }
  });

  refresh();
  return { refresh };
}

/* ---------- picker modal ---------- */
// options: { selectedIds, onConfirm(ids) }
async function openAttachmentPicker(options) {
  const { onConfirm } = options;
  const selected = new Set(options.selectedIds || []);

  const overlay = docEl("div", "doc-modal");
  const panel = docEl("div", "doc-modal-panel");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Add documents");
  overlay.appendChild(panel);

  panel.appendChild(docEl("h4", "doc-modal-title", "Add documents"));

  panel.appendChild(
    createDropzone((result) => {
      result.added.forEach((d) => selected.add(d.id));
      load();
    })
  );

  const search = document.createElement("input");
  search.type = "text";
  search.placeholder = "Search documents…";
  search.className = "hidden";
  panel.appendChild(search);

  const list = docEl("div", "picker-list");
  panel.appendChild(list);

  const summary = docEl("div", "picker-summary");
  panel.appendChild(summary);

  const footer = docEl("div", "doc-modal-footer");
  const cancel = docEl("button", "btn btn-secondary", "Cancel");
  cancel.type = "button";
  const confirmBtn = docEl("button", "btn btn-primary");
  confirmBtn.type = "button";
  footer.append(cancel, confirmBtn);
  panel.appendChild(footer);

  let docs = [];

  function close() {
    document.removeEventListener("keydown", onKey);
    overlay.remove();
  }
  function onKey(e) {
    if (e.key === "Escape") close();
  }

  function renderSummary() {
    const chosen = docs.filter((d) => selected.has(d.id));
    const total = DocStore.sumBytes(chosen);
    confirmBtn.textContent = `Attach ${chosen.length}`;
    summary.textContent = chosen.length
      ? `${chosen.length} selected · ${DocStore.formatBytes(total)} total`
      : "No documents selected";
    summary.classList.toggle("is-warning", total > DocStore.WARN_TOTAL_BYTES);
    if (total > DocStore.WARN_TOTAL_BYTES) {
      summary.textContent += " — Gmail rejects attachments over 25 MB";
    }
  }

  function renderList() {
    const query = search.value.trim().toLowerCase();
    list.innerHTML = "";
    const visible = docs.filter((d) => !query || d.name.toLowerCase().includes(query));
    if (!docs.length) {
      list.appendChild(docEl("div", "picker-empty", "No documents yet. Upload some first."));
    } else if (!visible.length) {
      list.appendChild(docEl("div", "picker-empty", "No matches"));
    }
    visible.forEach((doc) => {
      const row = docEl("label", "picker-row");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = selected.has(doc.id);
      box.addEventListener("change", () => {
        if (box.checked) selected.add(doc.id);
        else selected.delete(doc.id);
        renderSummary();
      });
      row.append(box, docBadge(doc.name), docEl("span", "picker-name", doc.name), docEl("span", "picker-size", DocStore.formatBytes(doc.size)));
      list.appendChild(row);
    });
  }

  async function load() {
    docs = await DocStore.list();
    search.classList.toggle("hidden", docs.length <= 5);
    renderList();
    renderSummary();
  }

  search.addEventListener("input", renderList);
  cancel.addEventListener("click", close);
  overlay.addEventListener("mousedown", (e) => {
    if (e.target === overlay) close();
  });
  confirmBtn.addEventListener("click", () => {
    const ids = docs.filter((d) => selected.has(d.id)).map((d) => d.id);
    close();
    onConfirm(ids);
  });

  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  await load();
  confirmBtn.focus();
}

/* ---------- attachment field (template editors) ---------- */
// options: { onChange(ids) }
function createAttachmentField(container, options = {}) {
  let ids = [];
  container.innerHTML = "";
  container.classList.add("attachment-field");

  const label = docEl("label", "attachment-label", "Attachments");
  const chips = docEl("div", "attachment-chips");
  const footer = docEl("div", "attachment-footer");
  const addBtn = docEl("button", "btn btn-secondary");
  addBtn.type = "button";
  addBtn.appendChild(renderIcon(Icons.plus));
  addBtn.appendChild(docEl("span", "", "Add documents"));
  const total = docEl("span", "attachment-total");
  footer.append(addBtn, total);
  container.append(label, chips, footer);

  async function render() {
    const library = await DocStore.list();
    const attached = ids.map((id) => library.find((d) => d.id === id)).filter(Boolean);
    chips.innerHTML = "";
    if (!attached.length) {
      chips.appendChild(docEl("span", "attachment-empty", "No documents attached"));
    }
    attached.forEach((doc) => {
      const chip = docEl("span", "attachment-chip");
      chip.appendChild(docBadge(doc.name));
      const name = docEl("span", "chip-name", doc.name);
      name.title = `${doc.name} (${DocStore.formatBytes(doc.size)})`;
      chip.appendChild(name);
      const remove = docIconButton(Icons.x, `Remove ${doc.name}`, "chip-remove");
      remove.addEventListener("click", () => {
        ids = ids.filter((id) => id !== doc.id);
        render();
        options.onChange && options.onChange(ids.slice());
      });
      chip.appendChild(remove);
      chips.appendChild(chip);
    });
    const size = DocStore.sumBytes(attached);
    total.textContent = attached.length ? `${DocStore.formatBytes(size)} total` : "";
    total.classList.toggle("is-warning", size > DocStore.WARN_TOTAL_BYTES);
  }

  addBtn.addEventListener("click", () => {
    openAttachmentPicker({
      selectedIds: ids,
      onConfirm: (next) => {
        ids = next;
        render();
        options.onChange && options.onChange(ids.slice());
      },
    });
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[DocStore.META_KEY]) render();
  });

  render();
  return {
    getIds: () => ids.slice(),
    setIds(next) {
      ids = Array.isArray(next) ? next.slice() : [];
      render();
    },
  };
}
