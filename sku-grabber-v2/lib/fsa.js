// File System Access directory handle: pick once, persist in IndexedDB, re-grant.

const DB_NAME = "skuGrabber";
const STORE = "handles";
const KEY = "downloadDir";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, val) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(val, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Prompt the user to choose a folder (needs a user gesture). Persists the handle.
export async function pickDir() {
  const handle = await window.showDirectoryPicker({ mode: "readwrite" });
  await idbSet(KEY, handle);
  return handle;
}

// Return the saved handle, or null if none chosen yet.
export async function getSavedDir() {
  return (await idbGet(KEY)) || null;
}

// Ensure we have read/write permission on the saved handle.
// May require a user gesture to re-grant after a browser restart.
// Returns the handle if usable, else null.
export async function ensureDir() {
  const handle = await getSavedDir();
  if (!handle) return null;
  const opts = { mode: "readwrite" };
  if ((await handle.queryPermission(opts)) === "granted") return handle;
  if ((await handle.requestPermission(opts)) === "granted") return handle;
  return null;
}

// Write a blob into the directory, creating nested subfolders as needed.
// `relPath` uses "/" separators, e.g. "products/LD01849/LD01849 (1).jpg".
export async function writeFile(dirHandle, relPath, blob) {
  const parts = relPath.split("/").filter(Boolean);
  const fileName = parts.pop();
  let dir = dirHandle;
  for (const part of parts) {
    dir = await dir.getDirectoryHandle(part, { create: true });
  }
  const fileHandle = await dir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(blob);
  await writable.close();
}
