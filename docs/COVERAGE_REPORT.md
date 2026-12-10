# ReachIn Coverage Report

Inventory of what the extension declares and uses: permissions, Chrome APIs, contexts, messages, storage, UI surfaces and LinkedIn selectors. Code paths are relative to `extension/`.

_Last reviewed: December 2026, version 1.2.0._

---

## Summary

| Area | Count |
|------|-------|
| Permissions | 4 (`storage`, `activeTab`, `tabs`, `scripting`) + 1 host pattern |
| Execution contexts | 4 (popup, full-tab editor, service worker, content script) |
| Message actions | 8 |
| `chrome.storage.local` keys | 25 |
| IndexedDB databases | 1 (`reachin-docs`) |
| External network calls | 0 |
| Third-party libraries | 0 |
| Automated tests | 0 |

---

## Permissions

| Permission | Used by | Purpose |
|------------|---------|---------|
| `storage` | all contexts | Settings, history, templates, collection state, document metadata |
| `activeTab` | popup | Work with the tab the user is on when they click Collect |
| `tabs` | service worker, popup | Read tab URLs to find or detect LinkedIn; open, switch to and navigate the search tab; open drafts and the editor |
| `scripting` | `collection-flow-manager.js` (`ensureContentScript`) | Inject the content script into a LinkedIn tab opened before install or update |
| Host `https://www.linkedin.com/*` | manifest content script, `executeScript` | Run the collection script on LinkedIn |

No `<all_urls>`, no optional permissions, no remote code.

---

## Execution Contexts

| Context | Files | Role |
|---------|-------|------|
| Popup | `popup.html`, `popup.js`, `ui/*`, `markdown.js`, `attachments.js`, `mail-clients.js` | Collect form, results, outreach, history, documents, settings |
| Full-tab editor | `editor.html`, `editor.js` (+ shared UI modules) | Template and document management in a tab |
| Service worker | `background.js`, `collection-flow-manager.js`, `collection-utils.js`, `outreach-templates.js` | Collection flow, defaults, tab lifecycle, popup reopen |
| Content script | `collection-utils.js`, `content.js` | LinkedIn DOM: search, scroll, expand, extract |

No options page, offscreen document or side panel.

---

## Chrome APIs Used

| API | Where | Purpose |
|-----|-------|---------|
| `runtime.onInstalled` | background | Install defaults |
| `runtime.onMessage` / `sendMessage` | background, content, popup | Message routing |
| `runtime.lastError` | background, flow manager, popup | Error checks |
| `runtime.getURL` | popup | Open `editor.html` |
| `storage.local.get` / `set` / `remove` / `clear` / `getBytesInUse` | all | State and settings |
| `storage.onChanged` | background, content, popup, editor, doc-ui | Live sync between contexts |
| `tabs.query` / `get` / `create` / `update` | flow manager, popup | Find, open, focus and navigate tabs; drafts |
| `tabs.sendMessage` | flow manager | Messages to the content script |
| `tabs.onUpdated` / `onRemoved` / `onActivated` | background, flow manager, popup | Page-ready detection, cleanup, tab switch |
| `windows.update` | flow manager | Bring the LinkedIn window to front |
| `scripting.executeScript` | flow manager | Probe and inject the content script |
| `action.openPopup` | flow manager | Best-effort popup reopen |

### Web APIs

| API | Where | Purpose |
|-----|-------|---------|
| IndexedDB | `attachments.js` | Document file storage |
| `navigator.clipboard.writeText` | popup, editor | Copy emails and plain text |
| Clipboard `text/html` on paste | `md-editor.js` | Keep formatting of pasted text |
| `DOMParser` | `markdown.js` | Convert pasted HTML to Markdown |
| `document.execCommand("insertText")` | `md-editor.js` | Editor edits that keep undo history |
| `URL.createObjectURL` | `doc-ui.js` | Document downloads |
| `matchMedia` | popup, editor | System theme |

### Not used

No `fetch`, `XMLHttpRequest`, WebSocket, analytics, error reporting or CDN scripts.

---

## Message Actions

| Action | Direction | Purpose |
|--------|-----------|---------|
| `startSmartCollect` | popup → background | Start a collection with keywords and options |
| `getCollectionFlow` | popup → background | Read the current flow state |
| `resumeCollectionFlow` | popup → background | Resume waiting for the page after the popup reopens |
| `openPopupOnTabReady` | popup → background | Reopen the popup when a tab finishes loading |
| `searchPageReady` | content → background | Report that the search page loaded |
| `checkSearchPageReady` | background → content | Ask whether the search results are ready for the keywords |
| `updateSearchInput` | background → content | Put keywords into LinkedIn's search box |
| `collectEmails` | background → content | Scroll, expand and extract; returns `{ emails, totalFound }` |

---

## Storage

### `chrome.storage.local`

| Key | Purpose |
|-----|---------|
| `theme`, `scrollSpeed`, `includeUnique`, `preferredMailClient` | Settings (defaults set on install) |
| `keywords`, `scrollCount`, `excludeKeywords` | Last collect form values |
| `outreachTemplate`, `outreachTemplates` | Default template id and template list (with `attachmentIds`, `resumeLink`) |
| `documents` | Document metadata (id, name, size, type) |
| `history` | Past collections |
| `cachedEmails` | Emails already collected, for unique mode |
| `collectedEmails` | Latest results |
| `collectionFlowState`, `collectionIntent`, `collectionState`, `collectionError`, `collectionNoEmails`, `collectionCompleteToast`, `collectionWatchToken` | Collection flow state, outcome messages, and a change signal for the content script |
| `activeCollectionTabId`, `currentTabUrl` | Tab tracking |
| `scrollProgress` | Live scroll progress |
| `generatedSubject`, `generatedBody` | Legacy outreach fields (read only) |

Full schemas: [`STORAGE.md`](STORAGE.md).

### IndexedDB

| Database | Store | Contents | Limits |
|----------|-------|----------|--------|
| `reachin-docs` | `files` | Document blobs keyed by id | 5 MB per file, 25 MB total; PDF, DOC, DOCX, TXT, PNG, JPG |

"Clear All Data" clears `chrome.storage.local` and the `files` store.

---

## UI Surfaces

| Surface | Main elements |
|---------|---------------|
| Popup — main | Keywords, scroll count, exclude, Collect, 4-step progress, scroll bar, results with copy |
| Popup — outreach | Template select, subject, Markdown editor (B, I, link, lists, Edit/Preview, expand), attachment chips with tick and download, Download all icon, + picker, Open Draft, draft banner |
| Popup — documents | Dropzone, document list (download, rename, delete), usage bar |
| Popup — history | Expandable entries with copy and delete |
| Popup — settings | Theme, scroll speed, unique emails, mail client, default template, template editor with attachments and resume link, storage usage, Clear All Data, About |
| Attachment picker (modal) | Dropzone, searchable list, Attach N |
| Full-tab editor | Templates tab (split editor and preview, attachments, resume link, copy plain text) and Documents tab |

---

## LinkedIn Selectors

| Selector | Purpose |
|----------|---------|
| `.search-global-typeahead__input` | Global search input |
| `.search-global-typeahead__overlay` | Suggestion overlay |
| `button.see-more`, `button[aria-label*="see more"]`, `button[aria-label*="Show more"]` | Expand truncated posts |
| `a[href^="mailto:"]` | Emails in links |
| `document.body.innerText` + email regex | Emails in text |
| `main` | Scroll container (fallback `document.documentElement`) |

Details: [`CONTENT_SCRIPT.md`](CONTENT_SCRIPT.md).

---

## Gaps

| Gap | Notes |
|-----|-------|
| No automated tests | Manual checklist in `.claude/rules/testing.md` |
| Selectors spread through `content.js` | Breaks when LinkedIn changes markup |
| Long collections and service-worker shutdown | A collection already running isn't resumed if Chrome stops the worker |
| Email false positives | Text like `name@2x.png` can match the email regex |
| Draft URL limit | 7,000-character cap is an estimate; check Outlook and mailto with large lists |
| Attachments are manual | Draft URLs can't carry files; users download and attach |

See [`TECHNICAL_DEBT.md`](TECHNICAL_DEBT.md).
