// Multi-SKU session storage (chrome.storage.local).
// A session is an array of products: { id, sku, product, images: [{ url, role }] }.

const KEY = "session";

export async function getSession() {
  const r = await chrome.storage.local.get(KEY);
  return r[KEY] || [];
}

async function setSession(products) {
  await chrome.storage.local.set({ [KEY]: products });
  return products;
}

export async function clearSession() {
  await chrome.storage.local.remove(KEY);
}

function roleFor(i) {
  return i === 0 ? "main" : "gallery";
}

function makeProduct(sku, urls, product = "") {
  return {
    id: crypto.randomUUID(),
    sku,
    product,
    images: urls.map((url, i) => ({ url, role: roleFor(i) })),
  };
}

// Add a product. If a product with the same SKU exists, append its images
// (de-duplicated by URL) instead of creating a duplicate.
export async function addProduct(sku, urls, product = "") {
  const products = await getSession();
  const existing = products.find((p) => p.sku === sku);
  if (existing) {
    const seen = new Set(existing.images.map((im) => im.url));
    for (const url of urls) {
      if (!seen.has(url)) {
        existing.images.push({ url, role: roleFor(existing.images.length) });
        seen.add(url);
      }
    }
  } else {
    products.push(makeProduct(sku, urls, product));
  }
  return setSession(products);
}

export async function removeProduct(id) {
  const products = (await getSession()).filter((p) => p.id !== id);
  return setSession(products);
}

export async function removeImage(productId, url) {
  const products = await getSession();
  const p = products.find((x) => x.id === productId);
  if (p) {
    p.images = p.images.filter((im) => im.url !== url);
    p.images.forEach((im, i) => (im.role = roleFor(i)));
  }
  return setSession(products);
}

// Make an image the main one (move to front, re-role).
export async function setMainImage(productId, url) {
  const products = await getSession();
  const p = products.find((x) => x.id === productId);
  if (p) {
    const idx = p.images.findIndex((im) => im.url === url);
    if (idx > 0) {
      const [im] = p.images.splice(idx, 1);
      p.images.unshift(im);
      p.images.forEach((x, i) => (x.role = roleFor(i)));
    }
  }
  return setSession(products);
}

export async function updateProductMeta(id, { sku, product }) {
  const products = await getSession();
  const p = products.find((x) => x.id === id);
  if (p) {
    if (sku != null) p.sku = sku;
    if (product != null) p.product = product;
  }
  return setSession(products);
}
