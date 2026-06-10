# SKU Image Grabber v2

Grab product images from open browser tabs (or Chrome tab groups), name them by
SKU, and save them — with multi-product sessions, auto-detected SKUs, optional
format conversion, JSON/CSV export, and a choice of save location.

> v1 lives in `../sku-grabber/` and is unchanged. v2 is a separate, standalone
> extension — load whichever you prefer.

## Install (unpacked)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right)
3. **Load unpacked** → select this `sku-grabber-v2/` folder
4. Pin the toolbar icon. Right-click it → **Options** for settings.

## Two ways to work

**Quick (popup):** open the product's image tabs, click the icon, confirm the
(auto-detected) SKU, hit **Download**.

**Multi-SKU session:** for several products at once.
- *Add-to-session:* type/confirm a SKU, **+ Add to session**, close those tabs,
  open the next product, repeat. Then open **Session** → **Download all**.
- *Tab groups:* put each product's image tabs in a Chrome tab group and name the
  group with the SKU. Open **Session** → **Import tab groups** → **Download all**.

## Features (all toggle in Settings)

| Feature | Notes |
|---|---|
| **Save location** | *Downloads subfolder* (fast, `Downloads/products/{sku}/`) **or** *Pick any folder* via the File System Access API (anywhere on disk). |
| **Silent download** | Skip Chrome's "save as" prompt (downloads mode). |
| **Filename template** | `{sku} ({n}).{ext}` by default — tokens `{sku} {n} {ext} {product}`. |
| **SKU auto-detect** | Sources in a priority order you set: tab-group name, URL regex, page title/URL heuristic. Always editable before saving. |
| **Format conversion** | Off by default. Convert to JPG / PNG / WebP with a quality setting. |
| **Export** | JSON, CSV, or both. JSON shape matches v1's per-product object (in an array). |

## Important limitations (browser-imposed)

- **Downloads mode can only write inside your Downloads folder** (subfolders are
  fine). To save anywhere else, switch *Save location* to **Pick any folder**.
- **Pick-a-folder mode** needs a folder chosen once (Settings → Choose folder).
  After a browser restart Chrome may re-ask for permission — run the download from
  the **Session** page (a real tab) so the permission prompt and the long write
  operation aren't interrupted by the popup closing. Big batches: prefer the
  Session page regardless.
- **Conversion output is JPG / PNG / WebP only.** AVIF and GIF cannot be written
  by the browser canvas (decoding them *in* is fine).

## Export formats

**JSON** — array of products:
```json
[
  {
    "sku": "LD01849",
    "product": "",
    "images": [
      { "filename": "LD01849 (1).jpg", "url": "https://…", "role": "main" },
      { "filename": "LD01849 (2).jpg", "url": "https://…", "role": "gallery" }
    ],
    "downloader_hint": "Use requests with headers: {'User-Agent': 'Mozilla/5.0', 'Referer': '<image domain root>'}"
  }
]
```

**CSV** — columns: `sku,product,filename,url,role`.

## Files

- `manifest.json` — MV3 config (`tabs`, `downloads`, `storage`, `tabGroups`, `<all_urls>`).
- `popup.html` / `popup.js` — quick capture.
- `session.html` / `session.js` — multi-SKU session manager + batch runner.
- `options.html` / `options.js` — settings.
- `styles.css` — shared dark theme.
- `lib/` — `settings`, `session`, `sku`, `tabs`, `convert`, `download`, `fsa`, `export`.

No background service worker: all fetch/convert/file-write work runs in page
contexts, where `URL.createObjectURL`, canvas, and the File System Access API are
available.
