---
paths:
  - "extension/assets/js/content.js"
---

# Content script

## DOM interaction

- Modify the LinkedIn DOM only for user-initiated actions (updating the search, clicking "see more").
- Do not inject CSS into LinkedIn pages.
- Mark clicked buttons with `data-clicked="true"` to avoid double clicks.
- Read page text with `textContent` / `innerText`, never by parsing `innerHTML`.
- Wrap DOM access in try/catch where elements may be missing.

## Selectors

LinkedIn changes its markup often; keep selectors easy to find and update `docs/CONTENT_SCRIPT.md` when they change. Current ones:

- Search input: `.search-global-typeahead__input`; overlay: `.search-global-typeahead__overlay`
- Expand: `button.see-more`, `button[aria-label*="see more"]`, `button[aria-label*="Show more"]`
- Extract: `a[href^="mailto:"]` and `document.body.innerText` with the email regex
- Scroll target: `main`, falling back to `document.documentElement`

## Extraction

- Lowercase emails, validate with `isValidEmail()`, apply `shouldExclude()` (case-insensitive), then sort.
- Return `{ emails, totalFound }` so the popup can tell "none found" from "all already collected".
- When `includeUnique` is on, skip and persist `cachedEmails`; keep the in-memory copy synced via `chrome.storage.onChanged`.
- Write scroll progress to `scrollProgress`; respect `scrollSpeed` (ms) and the 1–200 scroll count from `normalizeScrollCount`.
