// Session manager page: edit the multi-SKU session and run batch save/export.

import { loadSettings } from "./lib/settings.js";
import {
  getSession, clearSession, removeProduct, removeImage,
  setMainImage, updateProductMeta, addProduct,
} from "./lib/session.js";
import { getGroupedImageTabs } from "./lib/tabs.js";
import { sanitizeSegment } from "./lib/sku.js";
import { saveFiles } from "./lib/download.js";
import { exportSession } from "./lib/export.js";
import { pickDir, getSavedDir } from "./lib/fsa.js";

const $ = (id) => document.getElementById(id);
let settings = null;
let products = [];

function setStatus(msg, cls = "") { $("status").textContent = msg; $("status").className = cls; }

function showProgress(show) { $("progress").classList.toggle("show", show); }
function setProgress(done, total) {
  $("progress").querySelector("i").style.width = total ? `${Math.round((done / total) * 100)}%` : "0";
}

async function refreshModeline() {
  const parts = [];
  parts.push(settings.saveMode === "fsa" ? "Save: pick-a-folder (File System Access)" : `Save: Downloads/${settings.downloadsSubfolder}`);
  if (settings.saveMode === "fsa") {
    const dir = await getSavedDir();
    parts.push(dir ? `folder: “${dir.name}”` : "no folder chosen yet");
  } else {
    parts.push(settings.skipSavePrompt ? "no save-as prompt" : "asks where to save");
  }
  if (settings.convertEnabled) parts.push(`convert → ${settings.convertTarget}`);
  parts.push(`export: ${settings.exportFormat}`);
  $("modeline").textContent = parts.join("  ·  ");
  $("btnPickDir").style.display = settings.saveMode === "fsa" ? "" : "none";
}

function totals() {
  const imgs = products.reduce((s, p) => s + p.images.length, 0);
  $("stat").textContent = `${products.length} product${products.length === 1 ? "" : "s"} · ${imgs} image${imgs === 1 ? "" : "s"}`;
}

function render() {
  totals();
  const root = $("products");
  if (!products.length) {
    root.innerHTML = `<div class="empty-session">Session is empty.<br>Use the popup's “Add to session”, or “Import tab groups” above.</div>`;
    return;
  }
  root.innerHTML = "";
  for (const p of products) {
    const el = document.createElement("div");
    el.className = "product";
    el.innerHTML = `
      <div class="product-head">
        <input class="sku" type="text" value="${escapeAttr(p.sku)}" data-id="${p.id}" data-field="sku" placeholder="SKU">
        <input class="name" type="text" value="${escapeAttr(p.product || "")}" data-id="${p.id}" data-field="product" placeholder="Product name (optional)">
        <button class="rm" data-rm="${p.id}">Remove</button>
      </div>
      <div class="imgs">
        ${p.images.map((im) => `
          <div class="thumb">
            <span class="role ${im.role === "main" ? "main" : ""}">${im.role}</span>
            <img src="${escapeAttr(im.url)}" loading="lazy" referrerpolicy="no-referrer">
            <div class="meta">
              <button data-main="${p.id}" data-url="${escapeAttr(im.url)}">Main</button>
              <button data-delimg="${p.id}" data-url="${escapeAttr(im.url)}">✕</button>
            </div>
          </div>`).join("")}
      </div>`;
    root.appendChild(el);
  }
}

function escapeAttr(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }

// ── Event delegation for product cards ───────────────────────────
$("products").addEventListener("click", async (e) => {
  const t = e.target;
  if (t.dataset.rm) { products = await removeProduct(t.dataset.rm); render(); }
  else if (t.dataset.delimg) { products = await removeImage(t.dataset.delimg, t.dataset.url); render(); }
  else if (t.dataset.main) { products = await setMainImage(t.dataset.main, t.dataset.url); render(); }
});
$("products").addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset.field) {
    await updateProductMeta(t.dataset.id, { [t.dataset.field]: t.value.trim() });
    products = await getSession();
  }
});

// ── Tab groups ───────────────────────────────────────────────────
async function renderGroups() {
  const groups = await getGroupedImageTabs(settings, false);
  const box = $("groupsBox"), list = $("groupsList");
  if (!groups.length) { box.style.display = "none"; return; }
  box.style.display = "";
  list.innerHTML = groups.map((g, i) => `
    <div class="group-row">
      <span class="gt">${escapeAttr(g.title || "(untitled group)")}</span>
      <span class="gn">${g.tabs.length} image${g.tabs.length === 1 ? "" : "s"}</span>
      <button class="ghost" style="flex:none;width:auto;padding:6px 12px" data-grp="${i}">Import</button>
    </div>`).join("");
  list.querySelectorAll("[data-grp]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const g = groups[Number(btn.dataset.grp)];
      const sku = sanitizeSegment(g.title) || `group-${g.groupId}`;
      products = await addProduct(sku, g.tabs.map((t) => t.url));
      render();
      setStatus(`✓ Imported “${sku}” (${g.tabs.length})`, "ok");
    });
  });
}

$("btnImportGroups").addEventListener("click", async () => {
  const groups = await getGroupedImageTabs(settings, false);
  if (!groups.length) { setStatus("No tab groups with image tabs in this window", "err"); return; }
  for (const g of groups) {
    const sku = sanitizeSegment(g.title) || `group-${g.groupId}`;
    products = await addProduct(sku, g.tabs.map((t) => t.url));
  }
  render();
  setStatus(`✓ Imported ${groups.length} group(s)`, "ok");
});

// ── Batch actions ────────────────────────────────────────────────
$("btnDownloadAll").addEventListener("click", async () => {
  if (!products.length) { setStatus("Session is empty", "err"); return; }
  const bad = products.find((p) => !p.sku);
  if (bad) { setStatus("Every product needs a SKU", "err"); return; }
  $("btnDownloadAll").disabled = true;
  showProgress(true); setProgress(0, 1);
  setStatus("Saving…");
  try {
    const { ok, fail, errors } = await saveFiles(products, settings, (d, t) => { setProgress(d, t); setStatus(`Saving ${d}/${t}…`); });
    setStatus(fail === 0 ? `✓ Saved ${ok} images` : `${ok} ok, ${fail} failed (${errors[0]?.error || ""})`, fail === 0 ? "ok" : "err");
  } catch (e) {
    setStatus(String(e.message || e), "err");
  } finally {
    showProgress(false);
    $("btnDownloadAll").disabled = false;
  }
});

$("btnExportAll").addEventListener("click", async () => {
  if (!products.length) { setStatus("Session is empty", "err"); return; }
  try {
    await exportSession(products, settings, "sku-session");
    setStatus(`✓ Exported (${settings.exportFormat})`, "ok");
  } catch (e) { setStatus(String(e.message || e), "err"); }
});

$("btnPickDir").addEventListener("click", async () => {
  try { const dir = await pickDir(); setStatus(`✓ Folder set: “${dir.name}”`, "ok"); await refreshModeline(); }
  catch (e) { if (e?.name !== "AbortError") setStatus(String(e.message || e), "err"); }
});

$("btnClear").addEventListener("click", async () => {
  if (!products.length) return;
  if (!confirm("Clear the whole session?")) return;
  await clearSession();
  products = [];
  render();
  setStatus("Session cleared", "");
});

$("btnSettings").addEventListener("click", () => chrome.runtime.openOptionsPage());

(async function init() {
  settings = await loadSettings();
  products = await getSession();
  await refreshModeline();
  render();
  await renderGroups();
})();
