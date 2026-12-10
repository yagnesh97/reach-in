// Document library: file blobs live in IndexedDB (too large for chrome.storage),
// a small metadata list lives in chrome.storage.local ("documents") so screens
// can render instantly and stay in sync across the popup and the editor tab.
// Everything stays inside the browser — nothing is uploaded anywhere.
const DocStore = (function () {
  const DB_NAME = "reachin-docs";
  const STORE = "files";
  const META_KEY = "documents";

  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 25 * 1024 * 1024;
  const WARN_TOTAL_BYTES = 20 * 1024 * 1024; // Gmail rejects > 25 MB per email

  const MIME_BY_EXT = Object.freeze({
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    txt: "text/plain",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
  });
  const ACCEPT = Object.keys(MIME_BY_EXT).map((e) => "." + e).join(",");

  /* ---------- helpers ---------- */
  function getExtension(name) {
    const match = /\.([A-Za-z0-9]+)$/.exec(name || "");
    return match ? match[1].toLowerCase() : "";
  }

  function sanitizeName(name) {
    return String(name || "")
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
      .trim()
      .slice(0, 120);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function sumBytes(list) {
    return list.reduce((total, doc) => total + (doc.size || 0), 0);
  }

  function newId() {
    return "doc_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* ---------- storage plumbing ---------- */
  let dbPromise = null;
  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(STORE, { keyPath: "id" });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => {
          dbPromise = null;
          reject(request.error);
        };
      });
    }
    return dbPromise;
  }

  async function withStore(mode, run) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  function storageGet(keys) {
    return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
  }
  function storageSet(values) {
    return new Promise((resolve) => chrome.storage.local.set(values, resolve));
  }

  async function list() {
    const data = await storageGet([META_KEY]);
    return Array.isArray(data[META_KEY]) ? data[META_KEY] : [];
  }

  /* ---------- validation ---------- */
  function validate(file, runningTotal) {
    const ext = getExtension(file.name);
    if (!MIME_BY_EXT[ext]) {
      return "Unsupported file type (use PDF, DOCX, DOC, TXT, PNG or JPG)";
    }
    if (file.size === 0) return "File is empty";
    if (file.size > MAX_FILE_BYTES) {
      return `Larger than ${formatBytes(MAX_FILE_BYTES)} (${formatBytes(file.size)})`;
    }
    if (runningTotal + file.size > MAX_TOTAL_BYTES) {
      return `Would exceed the ${formatBytes(MAX_TOTAL_BYTES)} library limit`;
    }
    return null;
  }

  /* ---------- operations ---------- */
  // Adds several files; each is validated on its own so one bad file does not
  // block the others. Returns { added: [meta], errors: [{ name, error }] }.
  async function addFiles(files) {
    const meta = await list();
    let total = sumBytes(meta);
    const added = [];
    const errors = [];

    for (const file of Array.from(files)) {
      const error = validate(file, total);
      if (error) {
        errors.push({ name: file.name, error });
        continue;
      }
      const ext = getExtension(file.name);
      const id = newId();
      try {
        const blob = new Blob([file], { type: MIME_BY_EXT[ext] });
        await withStore("readwrite", (store) => store.put({ id, blob }));
      } catch (e) {
        errors.push({ name: file.name, error: "Could not save the file" });
        continue;
      }
      const entry = {
        id,
        name: sanitizeName(file.name) || `document.${ext}`,
        type: MIME_BY_EXT[ext],
        size: file.size,
        addedAt: Date.now(),
      };
      meta.push(entry);
      added.push(entry);
      total += file.size;
    }

    if (added.length) await storageSet({ [META_KEY]: meta });
    return { added, errors };
  }

  async function getFile(id) {
    const meta = (await list()).find((d) => d.id === id);
    if (!meta) return null;
    try {
      const record = await withStore("readonly", (store) => store.get(id));
      return record?.blob ? { meta, blob: record.blob } : null;
    } catch (e) {
      return null;
    }
  }

  async function rename(id, newName) {
    const meta = await list();
    const doc = meta.find((d) => d.id === id);
    if (!doc) return false;
    let name = sanitizeName(newName);
    if (!name) return false;
    const ext = getExtension(doc.name);
    if (getExtension(name) !== ext) name = `${name}.${ext}`;
    doc.name = name;
    await storageSet({ [META_KEY]: meta });
    return true;
  }

  async function templatesUsing(id) {
    const data = await storageGet(["outreachTemplates"]);
    return (data.outreachTemplates || []).filter((t) =>
      (t.attachmentIds || []).includes(id)
    );
  }

  // Deletes the file and detaches it from every template that used it.
  async function remove(id) {
    try {
      await withStore("readwrite", (store) => store.delete(id));
    } catch (e) {
      /* metadata cleanup below still runs */
    }
    const meta = (await list()).filter((d) => d.id !== id);
    const data = await storageGet(["outreachTemplates"]);
    const updates = { [META_KEY]: meta };
    if (data.outreachTemplates) {
      updates.outreachTemplates = data.outreachTemplates.map((t) =>
        t.attachmentIds?.includes(id)
          ? { ...t, attachmentIds: t.attachmentIds.filter((x) => x !== id) }
          : t
      );
    }
    await storageSet(updates);
  }

  // Used by "Clear All Data" (metadata is cleared by chrome.storage.local.clear).
  async function clearFiles() {
    try {
      await withStore("readwrite", (store) => store.clear());
    } catch (e) {
      /* nothing to clear */
    }
  }

  return {
    ACCEPT,
    MAX_FILE_BYTES,
    MAX_TOTAL_BYTES,
    WARN_TOTAL_BYTES,
    META_KEY,
    getExtension,
    formatBytes,
    sumBytes,
    list,
    addFiles,
    getFile,
    rename,
    remove,
    templatesUsing,
    clearFiles,
  };
})();
