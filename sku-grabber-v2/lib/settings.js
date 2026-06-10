// Settings: defaults + load/save to chrome.storage.sync.
// The FSA directory handle is NOT stored here (handles can't be cloned into
// chrome.storage) — it lives in IndexedDB, see lib/fsa.js.

export const DEFAULT_IMG_REGEX = "\\.(jpe?g|png|webp|gif|avif|bmp)([?#/]|$)";

export const DEFAULTS = {
  // ── Save location ──────────────────────────────────────────────
  saveMode: "downloads",            // "downloads" | "fsa"
  downloadsSubfolder: "products/{sku}",
  skipSavePrompt: true,             // chrome.downloads saveAs:false

  // ── Naming ─────────────────────────────────────────────────────
  filenameTemplate: "{sku} ({n}).{ext}",

  // ── Multi-SKU ──────────────────────────────────────────────────
  multiSkuMode: "both",             // "groups" | "session" | "both"

  // ── SKU auto-detect ────────────────────────────────────────────
  skuAutoDetect: true,
  skuSourceOrder: ["group", "regex", "heuristic"],
  skuUrlRegex: "",                  // user-defined, matched against tab URL

  // ── Export ─────────────────────────────────────────────────────
  exportFormat: "json",             // "json" | "csv" | "both"

  // ── Conversion ─────────────────────────────────────────────────
  convertEnabled: false,
  convertTarget: "jpg",             // "jpg" | "png" | "webp"
  convertQuality: 0.92,             // 0..1, used for jpg/webp
  convertOnlyIfDifferent: true,     // skip re-encode if source ext already matches

  // ── Tab detection ──────────────────────────────────────────────
  tabImageRegex: DEFAULT_IMG_REGEX,
  includeAllTabsDefault: false,
  closeTabsAfter: false,
};

export async function loadSettings() {
  const stored = await chrome.storage.sync.get("settings");
  return { ...DEFAULTS, ...(stored.settings || {}) };
}

export async function saveSettings(settings) {
  // Persist only known keys, merged over defaults.
  const clean = {};
  for (const k of Object.keys(DEFAULTS)) {
    if (k in settings) clean[k] = settings[k];
  }
  await chrome.storage.sync.set({ settings: clean });
}

export async function resetSettings() {
  await chrome.storage.sync.set({ settings: { ...DEFAULTS } });
}
