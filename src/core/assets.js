async function fetchWithTimeout(url, timeoutMs, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading ${url}`);
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export function loadImage(src, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out loading image: ${src}`));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
    };

    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error(`Failed to load image: ${src}`));
    };
    img.src = src;
  });
}

export class AssetLoader {
  constructor({ timeoutMs = 10000, fetchImpl = globalThis.fetch, imageLoader = loadImage } = {}) {
    this.timeoutMs = timeoutMs;
    this.fetchImpl = fetchImpl;
    this.imageLoader = imageLoader;
    this.images = new Map();
    this.data = new Map();
    this.audio = new Map();
  }

  async loadManifest(manifestUrl, onProgress = null) {
    const response = await fetchWithTimeout(manifestUrl, this.timeoutMs, this.fetchImpl);
    const manifest = await response.json();

    if (!manifest || typeof manifest !== "object") {
      throw new Error("Asset manifest must be a JSON object.");
    }

    const imageEntries = Array.isArray(manifest.images) ? manifest.images : [];
    const dataEntries = Array.isArray(manifest.data) ? manifest.data : [];
    const total = imageEntries.length + dataEntries.length;
    let loaded = 0;

    const tickProgress = (label) => {
      loaded += 1;
      if (typeof onProgress === "function") {
        onProgress({ loaded, total, label });
      }
    };

    for (const entry of imageEntries) {
      if (!entry?.id || !entry?.src) {
        throw new Error("Each image manifest entry must define 'id' and 'src'.");
      }
      if (!this.images.has(entry.id)) {
        const img = await this.imageLoader(entry.src, this.timeoutMs);
        this.images.set(entry.id, img);
      }
      tickProgress(entry.id);
    }

    for (const entry of dataEntries) {
      if (!entry?.id || !entry?.src) {
        throw new Error("Each data manifest entry must define 'id' and 'src'.");
      }
      if (!this.data.has(entry.id)) {
        const dataResp = await fetchWithTimeout(entry.src, this.timeoutMs, this.fetchImpl);
        const parsed = await dataResp.json();
        this.data.set(entry.id, parsed);
      }
      tickProgress(entry.id);
    }

    if (total === 0 && typeof onProgress === "function") {
      onProgress({ loaded: 0, total: 0, label: "manifest" });
    }

    return {
      version: manifest.version ?? 1,
      loadedCount: loaded,
      totalCount: total
    };
  }

  getImage(id) {
    return this.images.get(id) ?? null;
  }

  getData(id) {
    return this.data.get(id) ?? null;
  }

  dispose() {
    for (const img of this.images.values()) {
      if (img && typeof img === "object" && "src" in img) {
        img.src = "";
      }
    }
    this.images.clear();
    this.data.clear();
    this.audio.clear();
  }
}
