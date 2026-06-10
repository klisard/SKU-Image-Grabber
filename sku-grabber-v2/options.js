// Settings page wiring.

import { loadSettings, saveSettings, resetSettings, DEFAULTS } from "./lib/settings.js";
import { pickDir, getSavedDir } from "./lib/fsa.js";

const $ = (id) => document.getElementById(id);
let order = [];

const FIELDS = {
  text: ["downloadsSubfolder", "filenameTemplate", "skuUrlRegex", "tabImageRegex"],
  check: ["skipSavePrompt", "convertEnabled", "convertOnlyIfDifferent", "skuAutoDetect", "includeAllTabsDefault", "closeTabsAfter"],
  select: ["saveMode", "convertTarget", "multiSkuMode", "exportFormat"],
};

function renderOrder() {
  $("orderBox").innerHTML = order.map((src, i) => `
    <span class="order-item">
      ${i + 1}. ${src}
      <button data-up="${i}" ${i === 0 ? "disabled" : ""}>↑</button>
      <button data-down="${i}" ${i === order.length - 1 ? "disabled" : ""}>↓</button>
    </span>`).join("");
  $("orderBox").querySelectorAll("[data-up]").forEach((b) =>
    b.addEventListener("click", () => { const i = +b.dataset.up; [order[i - 1], order[i]] = [order[i], order[i - 1]]; renderOrder(); }));
  $("orderBox").querySelectorAll("[data-down]").forEach((b) =>
    b.addEventListener("click", () => { const i = +b.dataset.down; [order[i + 1], order[i]] = [order[i], order[i + 1]]; renderOrder(); }));
}

function toggleSaveOpts() {
  const fsa = $("saveMode").value === "fsa";
  $("downloadsOpts").style.display = fsa ? "none" : "";
  $("fsaOpts").style.display = fsa ? "" : "none";
  $("saveModeHint").textContent = fsa
    ? "Files write to a folder you choose (anywhere on disk). Choose it below, then run downloads from the session page."
    : "Fast and reliable, but limited to subfolders of your Downloads folder.";
}

async function refreshFsaState() {
  const dir = await getSavedDir();
  $("fsaState").textContent = dir ? `Current: “${dir.name}”` : "No folder chosen yet.";
}

function fill(s) {
  for (const id of FIELDS.text) $(id).value = s[id] ?? "";
  for (const id of FIELDS.check) $(id).checked = !!s[id];
  for (const id of FIELDS.select) $(id).value = s[id];
  $("convertQuality").value = s.convertQuality;
  $("qval").textContent = Number(s.convertQuality).toFixed(2);
  order = [...(s.skuSourceOrder || DEFAULTS.skuSourceOrder)];
  renderOrder();
  toggleSaveOpts();
}

function collect() {
  const out = {};
  for (const id of FIELDS.text) out[id] = $(id).value;
  for (const id of FIELDS.check) out[id] = $(id).checked;
  for (const id of FIELDS.select) out[id] = $(id).value;
  out.convertQuality = parseFloat($("convertQuality").value);
  out.skuSourceOrder = order;
  return out;
}

function flash(msg) { $("msg").textContent = msg; setTimeout(() => ($("msg").textContent = ""), 2000); }

$("saveMode").addEventListener("change", toggleSaveOpts);
$("convertQuality").addEventListener("input", () => ($("qval").textContent = Number($("convertQuality").value).toFixed(2)));

$("pickDir").addEventListener("click", async () => {
  try { const dir = await pickDir(); $("fsaState").textContent = `Current: “${dir.name}”`; }
  catch (e) { if (e?.name !== "AbortError") $("fsaState").textContent = String(e.message || e); }
});

$("save").addEventListener("click", async () => {
  // Validate regexes before saving.
  for (const id of ["skuUrlRegex", "tabImageRegex"]) {
    const v = $(id).value.trim();
    if (v) { try { new RegExp(v); } catch { flash(`Invalid regex in ${id}`); return; } }
  }
  await saveSettings(collect());
  flash("✓ Saved");
});

$("reset").addEventListener("click", async () => {
  await resetSettings();
  fill({ ...DEFAULTS });
  flash("Reset to defaults");
});

(async function init() {
  fill(await loadSettings());
  await refreshFsaState();
})();
