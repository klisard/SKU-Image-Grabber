// Image fetch + optional format conversion.
// Runs in a page context (popup/session/options) so URL.createObjectURL and
// canvas are available. Cross-origin bytes are readable thanks to
// host_permissions:<all_urls>, so the canvas is never tainted.

import { extFromUrl } from "./sku.js";

const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// Fetch an image and, if conversion is enabled, re-encode it.
// Returns { blob, ext } where ext is the final on-disk extension.
export async function prepareBlob(url, settings) {
  const srcExt = extFromUrl(url);

  // No conversion requested -> just return the raw bytes.
  if (!settings.convertEnabled) {
    const blob = await fetchBlob(url);
    return { blob, ext: srcExt };
  }

  const target = settings.convertTarget || "jpg";

  // Skip re-encode if already in the target format.
  if (settings.convertOnlyIfDifferent && srcExt === normalizeExt(target)) {
    const blob = await fetchBlob(url);
    return { blob, ext: srcExt };
  }

  const srcBlob = await fetchBlob(url);
  try {
    const bitmap = await createImageBitmap(srcBlob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d");
    // White background for formats without alpha (jpg) to avoid black fills.
    if (target === "jpg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();
    const type = MIME[target] || MIME.jpg;
    const quality = type === "image/png" ? undefined : settings.convertQuality;
    const outBlob = await canvas.convertToBlob({ type, quality });
    return { blob: outBlob, ext: normalizeExt(target) };
  } catch (e) {
    // Decode/encode failed (e.g. unusual codec) — fall back to original bytes.
    console.warn("Conversion failed, keeping original:", url, e);
    return { blob: srcBlob, ext: srcExt };
  }
}

function normalizeExt(target) {
  return target === "jpeg" ? "jpg" : target;
}

async function fetchBlob(url) {
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return await res.blob();
}
