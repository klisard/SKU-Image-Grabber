// Export a session (or single product) to JSON / CSV.
// JSON per-item shape mirrors v1: { sku, product, images:[{filename,url,role}] }.

import { applyTemplate, extFromUrl, sanitizeSegment } from "./sku.js";

// Compute the on-disk filename a given image would get (best-effort; uses
// source ext, or the conversion target when conversion is on).
function filenameFor(product, i, settings) {
  const sku = product.sku;
  const ext = settings.convertEnabled
    ? (settings.convertTarget === "jpeg" ? "jpg" : settings.convertTarget)
    : extFromUrl(product.images[i].url);
  return applyTemplate(settings.filenameTemplate, {
    sku,
    n: i + 1,
    ext,
    product: product.product,
  });
}

export function toJson(products, settings) {
  const out = products.map((p) => ({
    sku: p.sku,
    product: p.product || "",
    images: p.images.map((im, i) => ({
      filename: filenameFor(p, i, settings),
      url: im.url,
      role: im.role,
    })),
    downloader_hint:
      "Use requests with headers: {'User-Agent': 'Mozilla/5.0', 'Referer': '<image domain root>'}",
  }));
  return JSON.stringify(out, null, 2);
}

function csvCell(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(products, settings) {
  const rows = [["sku", "product", "filename", "url", "role"]];
  for (const p of products) {
    p.images.forEach((im, i) => {
      rows.push([p.sku, p.product || "", filenameFor(p, i, settings), im.url, im.role]);
    });
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

// Trigger a text-file download (JSON/CSV) via chrome.downloads.
export async function downloadText(text, filename, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  try {
    const id = await chrome.downloads.download({ url, filename, saveAs: false, conflictAction: "uniquify" });
    // Revoke once finished.
    const listener = (d) => {
      if (d.id === id && d.state && d.state.current !== "in_progress") {
        chrome.downloads.onChanged.removeListener(listener);
        URL.revokeObjectURL(url);
      }
    };
    chrome.downloads.onChanged.addListener(listener);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 60000);
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

// Build and download whichever export format(s) the settings call for.
export async function exportSession(products, settings, baseName = "sku-session") {
  const fmt = settings.exportFormat;
  if (fmt === "json" || fmt === "both") {
    await downloadText(toJson(products, settings), `${sanitizeSegment(baseName)}.json`, "application/json");
  }
  if (fmt === "csv" || fmt === "both") {
    await downloadText(toCsv(products, settings), `${sanitizeSegment(baseName)}.csv`, "text/csv");
  }
}
