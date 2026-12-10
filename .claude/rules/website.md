---
paths:
  - "website/**"
---

# Website

- Static HTML/CSS/JS only, no build step. Deployed on Vercel (Root Directory `website`, `cleanUrls` in `vercel.json`).
- Use root-relative paths (`/assets/...`, `/support`, `/privacy`) so clean URLs work.
- Support email and Chrome Web Store URL are set once in `SITE_CONFIG` in `assets/js/main.js`; elements use `data-support-email` / `data-store-link`. Don't hard-code them in HTML.
- `/support` and `/privacy` are the Web Store support and privacy-policy URLs: keep them live and keep `privacy.html` in sync with `PRIVACY.md`.
- Keep the "not affiliated with or endorsed by LinkedIn" disclaimer in every footer; never use the LinkedIn logo.
- No analytics or third-party scripts, matching the extension's privacy promise.
