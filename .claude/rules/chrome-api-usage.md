---
paths:
  - "extension/assets/js/**"
  - "extension/manifest.json"
---

# Chrome API usage

## Storage

- `chrome.storage.local` only — never `sync` or `session`.
- Keys are camelCase (`scrollSpeed`, `cachedEmails`, `collectionFlowState`). Document new keys in `docs/STORAGE.md`.
- Install defaults are set in `background.js` `onInstalled`; only fill keys that are missing.
- Document files go in IndexedDB through `DocStore` (`attachments.js`), never in `chrome.storage` (10 MB quota). Only metadata is kept under the `documents` key.

## Messaging

- Action strings are camelCase (`collectEmails`, `updateSearchInput`).
- Register a new action in both sender and receiver.
- Return `true` from `onMessage` listeners that call `sendResponse` asynchronously.

## Tabs

- Active tab: `chrome.tabs.query({ active: true, currentWindow: true })`.
- Remove temporary `tabs.onUpdated` listeners when done or on timeout.
- The collection tab is tracked in storage as `activeCollectionTabId`.
- When switching to an existing tab, focus both tab and window (`focusTab`), then request the popup (`tryOpenPopup` / `schedulePopupReopen`) — no page load fires in that case.

## Scripting

- Inject only into a specific `tabId` on `https://www.linkedin.com/*`, and only as the fallback in `ensureContentScript`.

## Errors

- Check `chrome.runtime.lastError` after `sendMessage`, `executeScript`, `tabs.get`, `tabs.update`.
- `chrome.action.openPopup()` may be refused without a user gesture; treat it as best effort.

## Permissions

- Do not add permissions without explicit need; see the security rules in `CLAUDE.md` for what to update.
