// SKU Image Grabber — popup logic

const IMG_RE = /\.(jpe?g|png|webp|gif|avif|bmp)([?#\/]|$)/i;

const $sku = document.getElementById("sku");
const $list = document.getElementById("tabList");
const $count = document.getElementById("count");
const $status = document.getElementById("status");
const $btnDl = document.getElementById("btnDownload");
const $btnJson = document.getElementById("btnJson");
const $closeAfter = document.getElementById("closeAfter");
const $allTabs = document.getElementById("allTabs");

let imageTabs = [];

function setStatus(msg, cls = "") {
  $status.textContent = msg;
  $status.className = cls;
}

function extFromUrl(url) {
  const m = url.match(/\.(jpe?g|png|webp|gif|avif|bmp)([?#\/]|$)/i);
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg";
}

async function refreshTabs() {
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const includeAll = $allTabs.checked;

  imageTabs = tabs.filter(t =>
    t.url &&
    /^https?:\/\//.test(t.url) &&
    (includeAll || IMG_RE.test(t.url))
  );

  $count.textContent = `${imageTabs.length} tab${imageTabs.length === 1 ? "" : "s"}`;

  if (!imageTabs.length) {
    $list.innerHTML = `<div class="empty">No image tabs detected in this window</div>`;
    $btnDl.disabled = $btnJson.disabled = true;
    return;
  }

  $btnDl.disabled = $btnJson.disabled = false;
  $list.innerHTML = imageTabs
    .map((t, i) => `
      <div class="tab-row">
        <span class="n">${i + 1}</span>
        <span class="url" title="${t.url}">${t.url}</span>
      </div>`)
    .join("");
}

function requireSku() {
  const sku = $sku.value.trim();
  if (!sku) {
    setStatus("Enter a SKU first", "err");
    $sku.focus();
    return null;
  }
  if (/[\\/:*?"<>|]/.test(sku)) {
    setStatus("SKU contains invalid filename characters", "err");
    return null;
  }
  return sku;
}

// ── Download all tabs as "SKU (N).ext" into Downloads/products/SKU/ ──────────
$btnDl.addEventListener("click", async () => {
  const sku = requireSku();
  if (!sku || !imageTabs.length) return;

  $btnDl.disabled = true;
  setStatus(`Downloading ${imageTabs.length} images…`);

  let ok = 0, fail = 0;

  for (let i = 0; i < imageTabs.length; i++) {
    const tab = imageTabs[i];
    const ext = extFromUrl(tab.url);
    const filename = `products/${sku}/${sku} (${i + 1}).${ext}`;
    try {
      await chrome.downloads.download({
        url: tab.url,
        filename,
        conflictAction: "uniquify",
      });
      ok++;
    } catch (e) {
      fail++;
      console.warn("Download failed:", tab.url, e);
    }
  }

  setStatus(
    fail === 0
      ? `✓ ${ok} images → Downloads/products/${sku}/`
      : `${ok} ok, ${fail} failed — see console`,
    fail === 0 ? "ok" : "err"
  );

  if ($closeAfter.checked && ok > 0) {
    await chrome.tabs.remove(imageTabs.map(t => t.id));
  }
  await refreshTabs();
  $btnDl.disabled = imageTabs.length === 0;
  $sku.value = "";
  $sku.focus();
});

// ── Copy JSON in image_downloader.py format ──────────────────────────────────
$btnJson.addEventListener("click", async () => {
  const sku = requireSku();
  if (!sku || !imageTabs.length) return;

  const data = {
    sku,
    product: "",
    images: imageTabs.map((t, i) => ({
      filename: `${sku} (${i + 1}).${extFromUrl(t.url)}`,
      url: t.url,
      role: i === 0 ? "main" : "gallery",
    })),
    downloader_hint:
      "Use requests with headers: {'User-Agent': 'Mozilla/5.0', 'Referer': '<image domain root>'}",
  };

  await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
  setStatus(`✓ JSON for ${imageTabs.length} images copied`, "ok");
});

$allTabs.addEventListener("change", refreshTabs);
$sku.addEventListener("keydown", e => {
  if (e.key === "Enter") $btnDl.click();
});

refreshTabs();
