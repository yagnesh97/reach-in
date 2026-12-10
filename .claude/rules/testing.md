---
paths:
  - "extension/**"
---

# Testing

There are no automated tests in the repo; test manually. After changing extension code, check syntax with `node --check` on the changed files, then reload the extension in `chrome://extensions` and refresh any open LinkedIn tab.

## Collection flow

Test each starting point:

1. Not on LinkedIn, no LinkedIn tab open → opens a new search tab and collects.
2. Not on LinkedIn, LinkedIn tab already open → switches to that tab, reopens the popup, collects.
3. LinkedIn, not a search page → navigates to the content search.
4. Search page with different keywords → updates the search.
5. Correct search page → collects immediately.
6. LinkedIn tab opened before the extension was (re)loaded → content script is injected and collection works.

Also: exclude keywords, unique mode (collect twice → "already collected" message), empty results, copy to clipboard.

## Outreach and documents

- Markdown toolbar, Edit/Preview, expand to full-tab editor; pasting formatted text keeps bold/italic/links/lists.
- Open Draft for Gmail, Outlook and mailto; plain-text body; long recipient lists are trimmed with a toast.
- Upload via dropzone (click and drop), size/type validation, attach to template, untick per send, download one / download all, draft banner.
- Deleting a document removes it from templates.

## Regression checklist

- [ ] Popup and editor open without console errors
- [ ] Theme switching (light / dark / system)
- [ ] History save, expand, copy, delete
- [ ] Settings and templates persist across popup close/reopen
- [ ] Clear All Data removes all storage keys and documents
- [ ] Switching tabs hides/shows results correctly

## LinkedIn compatibility

- Test on `linkedin.com/search/results/content`.
- Confirm selectors still match after LinkedIn UI changes (content script visible in DevTools → Sources).
