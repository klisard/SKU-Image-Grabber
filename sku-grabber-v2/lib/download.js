// Save routing: downloads mode (chrome.downloads) or FSA mode (pick-a-folder).
// Must run in a page context (popup/session/options).

import { applyTemplate, sanitizeSegment, extFromUrl } from "./sku.js";
import { prepareBlob } from "./convert.js";
import { ensureDir, writeFile } from "./fsa.js";

// products: [{ sku, product, images: [{ url, role }] }]
// onProgress(done, total, label) optional.
// Returns { ok, fail, errors: [{url, error}] }.
export async function saveFiles(products, settings, onProgress) {
  const total = products.reduce((s, p) => s + p.images.length, 0);
  let done = 0, ok = 0, fail = 0;
  const errors = [];

  let dirHandle = null;
  if (settings.saveMode === "fsa") {
    dirHandle = await ensureDir();
    if (!dirHandle) {
      throw new Error("No folder selected / permission denied. Pick a folder in Settings or on the session page.");
    }
  }

  for (const product of products) {
    const sku = sanitizeSegment(product.sku) || "unsorted";
    const subfolder = applyTemplate(settings.downloadsSubfolder, { sku, product: product.product });

    for (let i = 0; i < product.images.length; i++) {
      const img = product.images[i];
      const n = i + 1;
      try {
        if (settings.saveMode === "fsa") {
          const { blob, ext } = await prepareBlob(img.url, settings);
          const name = applyTemplate(settings.filenameTemplate, { sku, n, ext, product: product.product });
          await writeFile(dirHandle, joinPath(subfolder, name), blob);
        } else {
          await downloadOne(img.url, sku, n, subfolder, settings);
        }
        ok++;
      } catch (e) {
        fail++;
        errors.push({ url: img.url, error: String(e?.message || e) });
        console.warn("Save failed:", img.url, e);
      }
      done++;
      onProgress?.(done, total, `${sku} (${n})`);
    }
  }

  return { ok, fail, errors };
}

function joinPath(a, b) {
  return [a, b].filter(Boolean).join("/").replace(/\/+/g, "/");
}

// chrome.downloads path. Uses the raw URL when not converting (efficient),
// otherwise fetches+converts to a blob URL.
async function downloadOne(url, sku, n, subfolder, settings) {
  let downloadUrl = url;
  let ext;
  let objectUrl = null;

  if (settings.convertEnabled) {
    const prepared = await prepareBlob(url, settings);
    ext = prepared.ext;
    objectUrl = URL.createObjectURL(prepared.blob);
    downloadUrl = objectUrl;
  } else {
    ext = extFromUrl(url);
  }

  const name = applyTemplate(settings.filenameTemplate, { sku, n, ext, product: "" });
  const filename = joinPath(subfolder, name);

  const id = await chrome.downloads.download({
    url: downloadUrl,
    filename,
    saveAs: !settings.skipSavePrompt,
    conflictAction: "uniquify",
  });

  if (objectUrl != null) revokeWhenDone(id, objectUrl);
}

// Revoke a blob object URL once the download finishes (or after a timeout).
function revokeWhenDone(id, objectUrl) {
  const cleanup = () => {
    try { URL.revokeObjectURL(objectUrl); } catch {}
  };
  const listener = (delta) => {
    if (delta.id === id && delta.state && delta.state.current !== "in_progress") {
      chrome.downloads.onChanged.removeListener(listener);
      cleanup();
    }
  };
  chrome.downloads.onChanged.addListener(listener);
  setTimeout(() => {
    chrome.downloads.onChanged.removeListener(listener);
    cleanup();
  }, 120000);
}
