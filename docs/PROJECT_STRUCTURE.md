# ReachIn Project Structure

Folder and file reference for the ReachIn repository: the Chrome extension, its website, and documentation.

---

## Directory Tree

```
linkedin/
├── .claude/
│   └── rules/                          # Claude Code rules, scoped by path
│       ├── chrome-api-usage.md
│       ├── content-script.md
│       ├── extension-architecture.md
│       ├── javascript-standards.md
│       ├── testing.md
│       └── website.md
├── extension/                          # Chrome extension (load unpacked / zip for the store)
│   ├── manifest.json                   # MV3 manifest
│   ├── popup.html                      # Toolbar popup: main, history, documents, settings views
│   ├── editor.html                     # Full-tab template and document editor
│   └── assets/
│       ├── css/
│       │   ├── popup.css               # Themes, popup layout, editor, documents, chips, banner
│       │   └── editor.css              # Full-tab editor layout
│       ├── icons/
│       │   ├── icon-16.png
│       │   ├── icon-32.png
│       │   ├── icon-48.png
│       │   └── icon-128.png
│       └── js/
│           ├── background.js           # Service worker: install defaults, messages, tab events
│           ├── collection-flow-manager.js  # Collection state machine and tab orchestration
│           ├── collection-utils.js     # Shared constants and helpers (worker + content script)
│           ├── content.js              # LinkedIn DOM: scroll, expand, extract emails
│           ├── popup.js                # Popup controller
│           ├── editor.js               # Full-tab editor controller
│           ├── attachments.js          # DocStore: document library in IndexedDB
│           ├── markdown.js             # Markdown ↔ HTML / plain text converter
│           ├── mail-clients.js         # Gmail / Outlook / mailto draft URLs
│           ├── outreach-templates.js   # Built-in outreach templates
│           └── ui/
│               ├── icons.js            # SVG icons and icon buttons
│               ├── toast.js            # Toast notifications
│               ├── md-editor.js        # Markdown editor toolbar, preview, paste
│               └── doc-ui.js           # Dropzone, documents panel, attachment picker
├── website/                            # Static site deployed on Vercel
│   ├── index.html                      # Home page
│   ├── support.html                    # Support / FAQ (Web Store support URL)
│   ├── privacy.html                    # Privacy policy (Web Store privacy URL)
│   ├── 404.html
│   ├── vercel.json                     # cleanUrls
│   └── assets/
│       ├── css/styles.css
│       ├── js/main.js                  # SITE_CONFIG (support email, store URL), page scripts
│       └── img/                        # Icon and screenshots
├── docs/                               # Engineering documentation (paths relative to extension/)
├── CLAUDE.md                           # Project rules for Claude Code
├── PRIVACY.md                          # User-facing privacy policy
├── README.md                           # Project overview, install, layout
├── LICENSE                             # MIT
└── .gitignore
```

---

## Extension Files

### Entry points

| File | Purpose |
|------|---------|
| `manifest.json` | Metadata, permissions (`storage`, `activeTab`, `tabs`, `scripting`), host access to `https://www.linkedin.com/*`, service worker, content scripts, popup |
| `popup.html` | Popup shell with main (collect + outreach), history, documents and settings views |
| `editor.html` | Full-tab editor with Templates and Documents tabs, opened from the popup's expand button |

### `assets/js/`

| File | Lines | Context | Purpose |
|------|-------|---------|---------|
| `popup.js` | ~1350 | Popup | UI, settings, history, outreach (templates, Markdown editor, attachments, draft banner), starts collection |
| `collection-flow-manager.js` | ~740 | Service worker | Finds/focuses/opens the LinkedIn tab, navigates, waits for the page, injects the content script if missing, runs collection, saves results and history |
| `content.js` | ~450 | Content script | Scrolls results, expands posts, extracts and filters emails, updates the search input |
| `editor.js` | ~290 | Editor tab | Template editing with split preview, documents tab |
| `markdown.js` | ~230 | Popup, editor | `toHtml`, `toPlainText`, `fromHtml` (paste), `escapeHtml` |
| `attachments.js` | ~230 | Popup, editor | `DocStore`: add, list, rename, remove, download documents; limits and validation |
| `collection-utils.js` | ~120 | Worker, content | Flow states, keyword handling, search URL, scroll count limits |
| `background.js` | ~105 | Service worker | Install defaults, message routing, tab lifecycle |
| `mail-clients.js` | ~70 | Popup | Draft URLs with a length limit for long recipient lists |
| `outreach-templates.js` | ~65 | Worker, popup | Built-in templates |

### `assets/js/ui/`

| File | Purpose |
|------|---------|
| `icons.js` | SVG icon set and `createIconButton` |
| `toast.js` | `showToast` notifications |
| `md-editor.js` | `createMarkdownEditor`: toolbar, shortcuts, Edit/Preview, expand, formatted paste |
| `doc-ui.js` | `createDropzone`, `createDocumentsPanel`, `openAttachmentPicker`, `createAttachmentField`, downloads |

### Script load order

- **Service worker:** `background.js` → `importScripts` of `outreach-templates.js`, `collection-utils.js`, `collection-flow-manager.js`.
- **Content script** (manifest, or injected by `ensureContentScript`): `collection-utils.js`, `content.js`.
- **Popup:** `collection-utils.js`, `ui/icons.js`, `ui/toast.js`, `attachments.js`, `ui/doc-ui.js`, `markdown.js`, `ui/md-editor.js`, `mail-clients.js`, `outreach-templates.js`, `popup.js`.

---

## Module Relationships

```mermaid
flowchart TD
  manifest[manifest.json]
  popup[popup.html + popup.js]
  editor[editor.html + editor.js]
  bg[background.js + collection-flow-manager.js]
  content[content.js]
  storage[(chrome.storage.local)]
  idb[(IndexedDB reachin-docs)]

  manifest -->|action.default_popup| popup
  manifest -->|background.service_worker| bg
  manifest -->|content_scripts| content

  popup -->|runtime.sendMessage startSmartCollect| bg
  popup -->|tabs.create editor.html| editor
  bg -->|tabs.sendMessage collectEmails / updateSearchInput| content
  bg -->|scripting.executeScript fallback| content
  content -->|runtime.sendMessage searchPageReady| bg

  popup --> storage
  editor --> storage
  bg --> storage
  content --> storage
  popup --> idb
  editor --> idb
```

---

## Directory Responsibilities

| Directory | Responsibility |
|-----------|----------------|
| `extension/` | Everything shipped to users. This is the folder loaded unpacked and zipped for the Chrome Web Store. Nothing outside it is packaged. |
| `website/` | Public homepage, support and privacy pages used as the Web Store homepage, support and privacy-policy URLs. Vercel deploys only this folder (Root Directory `website`). |
| `docs/` | Engineering documentation. Code paths are relative to `extension/`. |
| `.claude/rules/` | Coding, privacy, security and testing rules for Claude Code, loaded by file path. Always-on rules are in `CLAUDE.md`. |

---

## Packaging

```bash
cd extension && zip -r ../reachin.zip . -x "*.DS_Store"
```

`*.zip` is ignored by git.
