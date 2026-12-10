# ReachIn

Chrome extension (Manifest V3) that collects publicly visible emails from LinkedIn post searches and helps draft outreach emails. Plus a static marketing/support website.

## Repository layout

- `extension/` — the extension. Load this folder unpacked in `chrome://extensions`; zip only this folder for the Web Store (`cd extension && zip -r ../reachin.zip . -x "*.DS_Store"`).
- `website/` — static HTML/CSS/JS site (home, `/support`, `/privacy`), deployed on Vercel with Root Directory `website`.
- `docs/` — technical docs. Code paths in docs are relative to `extension/`.

Scoped rules live in `.claude/rules/` and load when you work on matching files.

## Always-on rules

### Privacy (local-only)

- No network requests of any kind in the extension: no `fetch`, XHR, WebSocket, external APIs, CDN scripts or third-party libraries.
- No analytics, error reporting (Sentry etc.), telemetry or fingerprinting.
- Collection starts only on an explicit user action (Collect button) and reads only publicly visible LinkedIn content.
- Data lives in `chrome.storage.local` (settings, history, templates, document metadata) and IndexedDB `reachin-docs` (document files). Nothing else.
- "Clear All Data" must remove every storage key and all stored documents.
- Any new stored data: document it in `docs/STORAGE.md`, `PRIVACY.md` and `website/privacy.html`.

### Security

- Least privilege. Current permissions: `storage`, `activeTab`, `tabs`, `scripting`; host access `https://www.linkedin.com/*` only. Never add `<all_urls>` or broad hosts.
- Adding or changing a permission requires updating `docs/MANIFEST.md`, `docs/PRIVACY_AND_SECURITY.md`, `PRIVACY.md`, the README permissions table and the Web Store justification text.
- Never log email addresses or user keywords.
- Validate emails before storing (`isValidEmail()` in `content.js`).
- Put user or page text into the DOM with `textContent`. Use `innerHTML` only for static markup or for HTML that has gone through `escapeHtml()` / `Markdown.toHtml()` (which escapes first and allows only http(s)/mailto links).
- Confirm destructive actions (delete, reset, clear) with `confirm()`.

### Chrome Web Store

- Single purpose: collect publicly visible emails from LinkedIn post searches and help write outreach to them.
- Keep `PRIVACY.md`, `website/privacy.html` and the store listing in sync with actual behavior.
- Bump `version` in `extension/manifest.json` and the About line in `extension/popup.html` together (also `docs/MANIFEST.md`, `docs/LOCAL_DEVELOPMENT.md`).
