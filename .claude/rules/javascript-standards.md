---
paths:
  - "extension/assets/js/**"
  - "website/assets/js/**"
---

# JavaScript standards

- Vanilla JS only: no npm dependencies, bundlers or external libraries (the Markdown converter is in-house on purpose).
- `const` by default, `let` when reassigned, never `var`.
- Named functions for module logic; arrow functions for callbacks.
- Chrome APIs use callback style to match the existing code; wrap in a Promise where `async` flow is clearer (as `attachments.js` does).
- Reuse existing UI helpers before adding new ones: `Icons` / `createIconButton` (`ui/icons.js`), `showToast` (`ui/toast.js`), `createMarkdownEditor` (`ui/md-editor.js`), `createDropzone`, `openAttachmentPicker`, `createDocumentsPanel` (`ui/doc-ui.js`).
- User-facing errors go through `updateStatus()` or `showToast()`, never `alert()`.
- Keep changes minimal; remove dead code rather than leaving it unused.

## Content script pattern

```javascript
(function () {
  if (window.__linkedinEmailCollectorInitialized) return;
  window.__linkedinEmailCollectorInitialized = true;
  // ...
})();
```

## Async message handler

```javascript
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "myAction") {
    doWork().then((result) => sendResponse(result));
    return true; // keep the channel open
  }
});
```
