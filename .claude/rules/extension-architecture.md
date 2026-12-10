---
paths:
  - "extension/**/*.js"
  - "extension/**/*.html"
  - "extension/manifest.json"
---

# Extension architecture (MV3)

## Execution contexts

- **Popup** (`popup.html`, `popup.js`, `ui/*`): UI, settings, history, outreach editor, documents. Starts collection by sending `startSmartCollect` to the background. Never touches the LinkedIn DOM.
- **Full-tab editor** (`editor.html`, `editor.js`): template and document management in a tab. Shares storage with the popup and reacts to `chrome.storage.onChanged`.
- **Service worker** (`background.js` + `collection-flow-manager.js`, `collection-utils.js`, `outreach-templates.js` via `importScripts`): owns the collection flow — find/focus/open the LinkedIn tab, navigate to search, wait for the page, inject the content script if missing, send `collectEmails`, save results and history, reopen the popup. No DOM access.
- **Content script** (`collection-utils.js` + `content.js`, LinkedIn only): scroll, expand posts, extract emails, update the search input. Never renders extension UI.

New features must state which context owns the logic.

## Rules

- Cross-context communication only via `chrome.runtime.sendMessage` / `chrome.tabs.sendMessage` and shared `chrome.storage.local` keys.
- Collection state machine: `COLLECTION_FLOW_STATE` in `collection-utils.js` (IDLE → OPENING_LINKEDIN → NAVIGATING_TO_SEARCH → WAITING_FOR_PAGE → PREPARING_COLLECTION → COLLECTING → COMPLETED / ERROR). Add states there, not ad hoc.
- Content script is guarded by `window.__linkedinEmailCollectorInitialized`; programmatic injection (`ensureContentScript`) must probe that flag first, since injecting twice redeclares constants in `collection-utils.js`.
- Shared helpers go in `collection-utils.js` (loaded in both the service worker and the content script) instead of being duplicated.
- Settings live in the popup Settings view; there is no options page.
- Document new message actions in `docs/ARCHITECTURE.md`.

## Message actions

| Action | From → To |
|---|---|
| `startSmartCollect`, `getCollectionFlow`, `resumeCollectionFlow`, `openPopupOnTabReady` | popup → background |
| `searchPageReady` | content → background |
| `collectEmails`, `updateSearchInput`, `checkSearchPageReady` | background → content |
