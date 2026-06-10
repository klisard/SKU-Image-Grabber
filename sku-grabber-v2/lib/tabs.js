// Tab querying: image tabs in the current window, and tab-group mapping.

function imgRegex(settings) {
  try {
    return new RegExp(settings.tabImageRegex, "i");
  } catch {
    return /\.(jpe?g|png|webp|gif|avif|bmp)([?#/]|$)/i;
  }
}

// Image tabs in the current window (or all http tabs if includeAll).
export async function getImageTabs(settings, includeAll) {
  const re = imgRegex(settings);
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.filter(
    (t) => t.url && /^https?:\/\//.test(t.url) && (includeAll || re.test(t.url))
  );
}

// Map Chrome tab groups -> their image tabs, in the current window.
// Returns [{ groupId, title, color, tabs: [tab...] }] (groups with >=1 image tab).
export async function getGroupedImageTabs(settings, includeAll) {
  const re = imgRegex(settings);
  if (!chrome.tabGroups) return [];
  const groups = await chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT });
  const result = [];
  for (const g of groups) {
    const tabs = await chrome.tabs.query({ groupId: g.id });
    const imgs = tabs.filter(
      (t) => t.url && /^https?:\/\//.test(t.url) && (includeAll || re.test(t.url))
    );
    if (imgs.length) {
      result.push({ groupId: g.id, title: g.title || "", color: g.color, tabs: imgs });
    }
  }
  return result;
}

// The group title for a given tab id (or "" if ungrouped/unknown).
export async function groupTitleForTab(tab) {
  if (!chrome.tabGroups || !tab || tab.groupId == null || tab.groupId < 0) return "";
  try {
    const g = await chrome.tabGroups.get(tab.groupId);
    return g.title || "";
  } catch {
    return "";
  }
}
