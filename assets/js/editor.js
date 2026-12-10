// editor.js — full-tab template editor (Markdown, side-by-side preview)
document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  const templateSelect = $("templateSelect");
  const nameInput = $("templateName");
  const subjectInput = $("templateSubject");
  const bodyInput = $("templateBody");
  const saveButton = $("saveButton");
  const addButton = $("addButton");
  const deleteButton = $("deleteButton");
  const resetButton = $("resetButton");
  const copyPlainButton = $("copyPlainButton");
  const unsavedIndicator = $("unsavedIndicator");

  const resumeLinkInput = $("templateResumeLink");
  const bodyEditor = createMarkdownEditor(bodyInput, { split: true });
  const attachmentField = createAttachmentField($("templateAttachments"), {
    onChange: () => updateDirtyState(),
  });
  createDocumentsPanel($("documentsPanel"));

  const tabTemplates = $("tabTemplates");
  const tabDocuments = $("tabDocuments");
  function showTab(name) {
    const docs = name === "documents";
    $("documentsTab").classList.toggle("hidden", !docs);
    $("templatesTab").classList.toggle("hidden", docs);
    tabDocuments.classList.toggle("is-active", docs);
    tabTemplates.classList.toggle("is-active", !docs);
  }
  tabTemplates.addEventListener("click", () => showTab("templates"));
  tabDocuments.addEventListener("click", () => showTab("documents"));
  showTab("templates");

  let templates = [];
  let currentId = null;
  let baseline = null;

  init();

  function init() {
    $("saveIcon").appendChild(renderIcon(Icons.save));
    $("addIcon").appendChild(renderIcon(Icons.plus));
    $("deleteIcon").appendChild(renderIcon(Icons.delete));
    $("resetIcon").appendChild(renderIcon(Icons.rotateCcw));
    $("copyPlainIcon").appendChild(renderIcon(Icons.copy));

    chrome.storage.local.get(["theme", "outreachTemplates", "outreachTemplate"], (data) => {
      applyTheme(data.theme || "system");

      templates = data.outreachTemplates?.length
        ? data.outreachTemplates
        : structuredClone(DEFAULT_OUTREACH_TEMPLATES);
      if (!data.outreachTemplates?.length) {
        chrome.storage.local.set({ outreachTemplates: templates });
      }

      const requested = new URLSearchParams(location.search).get("id");
      const startId = [requested, data.outreachTemplate].find((id) =>
        templates.some((t) => t.id === id)
      );
      populateSelect();
      showTemplate(startId || templates[0].id);
    });

    bindEvents();
  }

  function applyTheme(theme) {
    const dark =
      theme === "dark" ||
      (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.body.setAttribute("data-theme", dark ? "dark" : "light");
  }

  function bindEvents() {
    templateSelect.addEventListener("change", () => {
      if (!confirmDiscard()) {
        templateSelect.value = currentId;
        return;
      }
      showTemplate(templateSelect.value);
    });
    [nameInput, subjectInput, bodyInput, resumeLinkInput].forEach((el) =>
      el.addEventListener("input", updateDirtyState)
    );
    saveButton.addEventListener("click", saveTemplate);
    addButton.addEventListener("click", addTemplate);
    deleteButton.addEventListener("click", deleteTemplate);
    resetButton.addEventListener("click", resetTemplate);

    copyPlainButton.addEventListener("click", () => {
      const text = Markdown.toPlainText(bodyInput.value).trim();
      if (!text) return showToast("Message is empty", "error");
      navigator.clipboard
        .writeText(text)
        .then(() => copied(copyPlainButton, "Plain text copied"))
        .catch(() => showToast("Could not copy to clipboard", "error"));
    });

    window.addEventListener("beforeunload", (e) => {
      if (isDirty()) {
        e.preventDefault();
        e.returnValue = "";
      }
    });

    // Pick up changes made from the popup while this tab is open (if no local edits).
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if (changes.theme) applyTheme(changes.theme.newValue || "system");
      if (changes.outreachTemplates && !isDirty()) {
        const next = changes.outreachTemplates.newValue;
        if (!next?.length) return;
        templates = next;
        populateSelect();
        showTemplate(templates.some((t) => t.id === currentId) ? currentId : templates[0].id);
      }
    });
  }

  function copied(button, message) {
    flashButtonSuccess(button);
    showToast(message, "success");
  }

  /* ---------- state ---------- */
  function getValues() {
    return {
      name: nameInput.value,
      subject: subjectInput.value,
      body: bodyInput.value,
      attachmentIds: JSON.stringify(attachmentField.getIds()),
      resumeLink: resumeLinkInput.value.trim(),
    };
  }

  function isDirty() {
    if (!baseline) return false;
    const c = getValues();
    return (
      c.name !== baseline.name ||
      c.subject !== baseline.subject ||
      c.body !== baseline.body ||
      c.attachmentIds !== baseline.attachmentIds ||
      c.resumeLink !== baseline.resumeLink
    );
  }

  function confirmDiscard() {
    return !isDirty() || confirm("You have unsaved changes. Discard them?");
  }

  function updateDirtyState() {
    const dirty = isDirty();
    saveButton.disabled = !dirty;
    unsavedIndicator.classList.toggle("hidden", !dirty);
  }

  function getTemplate(id) {
    return templates.find((t) => t.id === id);
  }

  function populateSelect() {
    templateSelect.innerHTML = "";
    templates.forEach((t) => {
      const option = document.createElement("option");
      option.value = t.id;
      option.textContent = t.name;
      templateSelect.appendChild(option);
    });
  }

  function showTemplate(id) {
    const template = getTemplate(id);
    if (!template) return;
    currentId = id;
    templateSelect.value = id;
    nameInput.value = template.name;
    subjectInput.value = template.subject;
    bodyInput.value = template.body;
    bodyEditor.refresh();
    attachmentField.setIds(template.attachmentIds || []);
    resumeLinkInput.value = template.resumeLink || "";
    baseline = getValues();

    const builtIn = template.builtIn === true;
    deleteButton.classList.toggle("hidden", builtIn);
    resetButton.classList.toggle("hidden", !builtIn);
    updateDirtyState();
  }

  function persist(callback) {
    chrome.storage.local.set({ outreachTemplates: templates }, callback);
  }

  /* ---------- actions ---------- */
  function saveTemplate() {
    const { name, subject, body } = getValues();
    if (!name.trim() || !subject.trim() || !body.trim()) {
      showToast("Name, subject and message are required", "error");
      return;
    }
    const resumeLink = resumeLinkInput.value.trim();
    if (resumeLink && !/^https?:\/\/\S+$/i.test(resumeLink)) {
      showToast("Resume link must start with http:// or https://", "error");
      return;
    }
    const index = templates.findIndex((t) => t.id === currentId);
    if (index === -1) return;

    templates[index] = {
      ...templates[index],
      name: name.trim(),
      subject: subject.trim(),
      body: body.trim(),
      attachmentIds: attachmentField.getIds(),
      resumeLink,
    };
    persist(() => {
      populateSelect();
      showTemplate(currentId);
      flashButtonSuccess(saveButton);
      showToast("Template saved", "success");
    });
  }

  function addTemplate() {
    if (!confirmDiscard()) return;
    const template = {
      id: "custom_" + Date.now(),
      name: "New Template",
      subject: "",
      body: "",
      attachmentIds: [],
      resumeLink: "",
      builtIn: false,
    };
    templates.push(template);
    persist(() => {
      populateSelect();
      showTemplate(template.id);
      nameInput.focus();
      nameInput.select();
      showToast("New template created", "success");
    });
  }

  function deleteTemplate() {
    const template = getTemplate(currentId);
    if (!template || template.builtIn) return;
    if (templates.length <= 1) {
      showToast("At least one template is required", "error");
      return;
    }
    if (!confirm(`Delete template "${template.name}"?`)) return;

    templates = templates.filter((t) => t.id !== currentId);
    chrome.storage.local.get(["outreachTemplate"], (data) => {
      const updates = { outreachTemplates: templates };
      if (data.outreachTemplate === template.id) updates.outreachTemplate = templates[0].id;
      chrome.storage.local.set(updates, () => {
        populateSelect();
        showTemplate(templates[0].id);
        showToast("Template deleted", "success");
      });
    });
  }

  function resetTemplate() {
    const original = DEFAULT_OUTREACH_TEMPLATES.find((t) => t.id === currentId);
    if (!original) return;
    if (!confirm(`Reset "${original.name}" to default content?`)) return;

    const index = templates.findIndex((t) => t.id === currentId);
    templates[index] = {
      ...original,
      attachmentIds: templates[index].attachmentIds || [],
      resumeLink: templates[index].resumeLink || "",
    };
    persist(() => {
      populateSelect();
      showTemplate(currentId);
      showToast("Template reset to default", "success");
    });
  }
});
