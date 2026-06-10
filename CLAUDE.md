# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A Chrome extension (MV3) for downloading product images from open browser tabs, named by SKU. Two standalone extensions in this repo:

- `sku-grabber/` — v1, frozen, do not modify
- `sku-grabber-v2/` — v2, active development

## Development commands

No build step. All code runs directly in Chrome as plain ES modules.

**Syntax-check all JS (ES module mode):**
```bash
for f in sku-grabber-v2/lib/*.js sku-grabber-v2/popup.js sku-grabber-v2/session.js sku-grabber-v2/options.js; do
  node --check --input-type=module < "$f" && echo "OK  $f" || echo "FAIL $f"
done
```

**Load / reload in Chrome:**
`chrome://extensions` → Developer mode → Load unpacked → select `sku-grabber-v2/`  
After any file change, click the reload icon on the extension card.

**Zip for Chrome Web Store upload:**
```bash
cd sku-grabber-v2 && zip -r ../sku-grabber-v2.zip . --exclude "*.zip"
```
(Windows: use 7-Zip or PowerShell `Compress-Archive`)

## v2 Architecture

All logic runs in **page contexts** (popup, session page, options page) — there is no background service worker. This is intentional: `URL.createObjectURL`, `OffscreenCanvas`, and the File System Access API are unavailable in MV3 service workers.

### Data flow

```
User opens image tabs
    ↓
popup.js / session.js   ← reads settings from lib/settings.js (chrome.storage.sync)
    ↓
lib/tabs.js             — queries chrome.tabs + chrome.tabGroups for image tabs
lib/sku.js              — detectSku(): tries group name → URL regex → heuristic
    ↓
lib/convert.js          — prepareBlob(): fetch → OffscreenCanvas re-encode (optional)
lib/download.js         — saveFiles(): routes to chrome.downloads OR FSA write
lib/fsa.js              — File System Access: pick folder, persist handle in IndexedDB
    ↓
lib/session.js          — multi-SKU session CRUD in chrome.storage.local
lib/export.js           — toJson() / toCsv() → downloadText() via blob URL
```

### Key design decisions

- **`<all_urls>` host permission** is required for `fetch()` in `lib/convert.js` to read cross-origin image bytes for re-encoding. Without it, conversion silently falls back to the original bytes.
- **FSA handles cannot be stored in `chrome.storage`** (not cloneable) — they live in IndexedDB (`lib/fsa.js`, db `skuGrabber`, store `handles`, key `downloadDir`).
- **Session page (`session.html`) is a full tab**, not a popup. Long-running FSA writes and permission re-grant prompts need a real document that won't be destroyed when the user clicks away.
- **Settings** are in `chrome.storage.sync` (synced across devices). FSA handle is local-only (IndexedDB). Session data is in `chrome.storage.local`.
- **Filename template tokens:** `{sku}`, `{n}` (1-based), `{ext}`, `{product}`. Applied in `lib/sku.js → applyTemplate()`.
- **Conversion output** is limited to jpg/png/webp by the browser canvas API. AVIF/GIF output is impossible.

### Settings schema

Defined and defaulted in `lib/settings.js → DEFAULTS`. Saved as a single `settings` key in `chrome.storage.sync`. Key settings that affect routing: `saveMode` (`"downloads"` | `"fsa"`), `convertEnabled`, `exportFormat` (`"json"` | `"csv"` | `"both"`), `skuSourceOrder` (array controlling auto-detect priority).

## Platform constraints

- `chrome.downloads` can only write inside the user's Downloads folder.
- After a browser restart, FSA `requestPermission()` may re-prompt — this must happen in the session page (a real document), not the popup.
- Canvas conversion: input supports webp/png/jpg/gif/bmp/avif via `createImageBitmap`; output is jpg/png/webp only.
