// Popup: quick single-product capture.

import { loadSettings } from "./lib/settings.js";
import { getImageTabs, groupTitleForTab } from "./lib/tabs.js";
import { detectSku, isValidSku } from "./lib/sku.js";
import { saveFiles } from "./lib/download.js";
import { addProduct } from "./lib/session.js";
import { exportSession, toJson } from "./lib/export.js";

const $ = (id) => document.getElementById(id);
const $sku = $("sku"), $list = $("tabList"), $count = $("count"), $status = $("status");
const $detect = $("detect");
const $closeAfter = $("closeAfter"), $allTabs = $("allTabs");

let settings = null;
let imageTabs = [];

function setStatus(msg, cls = "") { $status.textContent = msg; $status.className = cls; }

function busy(b) {
  for (const id of ["btnDownload", "btnAdd", "btnExport", "btnCopy"]) $(id).disabled = b || !imageTabs.length;
}

async function refresh() {
  imageTabs = await getImageTabs(settings, $allTabs.checked);
  $count.textContent = `${imageTabs.length} tab${imageTabs.length === 1 ? "" : "s"}`;

  if (!imageTabs.length) {
    $list.innerHTML = `<div class="empty">No image tabs detected in this window</div>`;
  } else {
    $list.innerHTML = imageTabs
      .map((t, i) => `<div class="tab-row"><span class="n">${i + 1}</span><span class="url" title="${t.url}">${t.url}</span></div>`)
      .join("");
  }
  busy(false);
}

// Auto-detect a SKU using the configured source order, scanning available tabs.
async function autoDetect() {
  if (!settings.skuAutoDetect) { $detect.textContent = ""; return; }
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  const groupTitle = await groupTitleForTab(active);

  // Try the active tab first, then each image tab, using the configured order.
  const candidates = [active, ...imageTabs].filter(Boolean);
  let found = "";
  for (const t of candidates) {
    const gt = t === active ? groupTitle : await groupTitleForTab(t);
    found = detectSku(t, settings, gt);
    if (found) break;
  }
  if (found && !$sku.value.trim()) {
    $sku.value = found;
    $detect.innerHTML = `auto-detected: <b>${found}</b> (editable)`;
  } else if (found) {
    $detect.innerHTML = `suggestion: <b>${found}</b>`;
  } else {
    $detect.textContent = "";
  }
}

function requireSku() {
  const sku = $sku.value.trim();
  if (!sku) { setStatus("Enter a SKU first", "err"); $sku.focus(); return null; }
  if (!isValidSku(sku)) { setStatus("SKU has invalid filename characters", "err"); return null; }
  return sku;
}

function currentProduct(sku) {
  return [{ sku, product: "", images: imageTabs.map((t) => ({ url: t.url })) }];
}

async function maybeCloseTabs() {
  if ($closeAfter.checked && imageTabs.length) {
    await chrome.tabs.remove(imageTabs.map((t) => t.id));
  }
}

// ── Download now ──────────────────────────────────────────────────
$("btnDownload").addEventListener("click", async () => {
  const sku = requireSku(); if (!sku || !imageTabs.length) return;
  busy(true); setStatus(`Saving ${imageTabs.length} images…`);
  try {
    const { ok, fail } = await saveFiles(currentProduct(sku), settings, (d, t) => setStatus(`Saving ${d}/${t}…`));
    setStatus(fail === 0 ? `✓ ${ok} saved` : `${ok} ok, ${fail} failed — see console`, fail === 0 ? "ok" : "err");
    await maybeCloseTabs();
    $sku.value = "";
    await refresh();
  } catch (e) {
    setStatus(String(e.message || e), "err");
    busy(false);
  }
});

// ── Add to session ───────────────────────────────────────────────
$("btnAdd").addEventListener("click", async () => {
  const sku = requireSku(); if (!sku || !imageTabs.length) return;
  await addProduct(sku, imageTabs.map((t) => t.url));
  setStatus(`✓ Added ${sku} (${imageTabs.length}) to session`, "ok");
  await maybeCloseTabs();
  $sku.value = "";
  await refresh();
});

// ── Export current as file ───────────────────────────────────────
$("btnExport").addEventListener("click", async () => {
  const sku = requireSku(); if (!sku || !imageTabs.length) return;
  try {
    await exportSession(currentProduct(sku), settings, sku);
    setStatus(`✓ Exported (${settings.exportFormat})`, "ok");
  } catch (e) { setStatus(String(e.message || e), "err"); }
});

// ── Copy JSON to clipboard ───────────────────────────────────────
$("btnCopy").addEventListener("click", async () => {
  const sku = requireSku(); if (!sku || !imageTabs.length) return;
  await navigator.clipboard.writeText(toJson(currentProduct(sku), settings));
  setStatus(`✓ JSON copied`, "ok");
});

$("btnSession").addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("session.html") }));
$("btnSettings").addEventListener("click", () => chrome.runtime.openOptionsPage());

$allTabs.addEventListener("change", refresh);
$sku.addEventListener("keydown", (e) => { if (e.key === "Enter") $("btnDownload").click(); });

(async function init() {
  settings = await loadSettings();
  $closeAfter.checked = settings.closeTabsAfter;
  $allTabs.checked = settings.includeAllTabsDefault;
  await refresh();
  await autoDetect();
  $sku.focus();
})();
