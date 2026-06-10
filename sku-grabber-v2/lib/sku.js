// SKU helpers: extension parsing, filename templating, validation, auto-detect.

const EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp)([?#/]|$)/i;

// Extension from a source URL (jpeg -> jpg). Mirrors v1 extFromUrl.
export function extFromUrl(url) {
  const m = url.match(EXT_RE);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
}

// Invalid Windows/cross-platform filename characters.
const BAD_FILENAME = /[\\/:*?"<>|]/;

export function isValidSku(sku) {
  return !!sku && !BAD_FILENAME.test(sku);
}

// Sanitize a string for use as a path segment (group titles can be anything).
export function sanitizeSegment(s) {
  return (s || "").replace(/[\\/:*?"<>|]/g, "_").trim();
}

// Build a filename from a template. Tokens: {sku} {n} {ext} {product}
export function applyTemplate(template, { sku, n, ext, product }) {
  return template
    .replace(/{sku}/g, sku ?? "")
    .replace(/{n}/g, n ?? "")
    .replace(/{ext}/g, ext ?? "")
    .replace(/{product}/g, product ?? "");
}

// Try to extract a SKU from a string using a user regex.
// If the regex has a capture group, use group 1; else the whole match.
function matchRegex(text, pattern) {
  if (!text || !pattern) return "";
  let re;
  try {
    re = new RegExp(pattern, "i");
  } catch {
    return "";
  }
  const m = text.match(re);
  if (!m) return "";
  return (m[1] ?? m[0] ?? "").trim();
}

// Heuristic: grab a SKU-looking token (letters+digits, e.g. LD01849) from text.
function heuristic(text) {
  if (!text) return "";
  const m = text.match(/\b([A-Z]{1,4}\d{3,})\b/i) || text.match(/\b(\d{5,})\b/);
  return m ? m[1] : "";
}

// Detect a SKU for a tab, trying configured sources in priority order.
// `groupTitle` is the Chrome tab group's title (may be undefined).
// Returns the first non-empty result, or "".
export function detectSku(tab, settings, groupTitle) {
  if (!settings.skuAutoDetect) return "";
  for (const source of settings.skuSourceOrder || []) {
    let v = "";
    if (source === "group") {
      v = sanitizeSegment(groupTitle || "");
    } else if (source === "regex") {
      v = matchRegex(tab?.url || "", settings.skuUrlRegex);
    } else if (source === "heuristic") {
      v = heuristic(tab?.title || "") || heuristic(tab?.url || "");
    }
    if (v) return v;
  }
  return "";
}
