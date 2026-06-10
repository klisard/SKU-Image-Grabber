# SKU Image Grabber — Chrome Extension

Grab product images from your open tabs in one click:
- **Download as SKU** → saves each image tab as `SKU (1).jpg`, `SKU (2).jpg`, ...
  into `Downloads/products/<SKU>/` — ready to upload to WordPress Media.
- **Copy JSON** → copies a JSON compatible with `image_downloader.py`
  (same format we've been using) if you prefer the Python workflow.

## Install (one time)

1. Open Chrome → go to `chrome://extensions`
2. Turn ON **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select this folder (`sku-grabber`)
5. Pin the extension from the puzzle icon for quick access

## Daily workflow

1. Open the product images in tabs (as you already do)
2. Click the extension icon
3. Type the SKU (e.g. `LD01849`) → press Enter or click **⬇ Download as SKU**
4. Done — files land in `Downloads/products/LD01849/` named
   `LD01849 (1).jpg`, `LD01849 (2).jpg`, ...
5. Optional: tick **Close tabs after download** to clean up automatically,
   then move to the next product's tabs and repeat.

The first tab (leftmost) becomes image **(1)** = the main product image,
so order your tabs accordingly.

## Notes

- Only tabs whose URL looks like a direct image (.jpg/.png/.webp/...) are
  picked up. Tick **Include all tabs** to grab every tab URL instead
  (useful for CDN URLs without an extension).
- Downloads go through Chrome itself, so they work even on sites that
  block scripts/bots — if the tab displays the image, it will download.
- No data leaves your browser; no external services are used.
