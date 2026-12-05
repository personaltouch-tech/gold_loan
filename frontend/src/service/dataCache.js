/**
 * High-Performance In-Memory Data Cache Layer
 * Provides instant (0ms) page transitions and prevents redundant network requests.
 * Automatically invalidates cache when data is created, updated, or deleted.
 */

class DataCache {
  constructor(defaultTtlMs = 5 * 60 * 1000) {
    this.cache = new Map();
    this.inFlight = new Map();
    this.defaultTtl = defaultTtlMs;
  }

  get(key) {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }
    return entry.data;
  }

  set(key, data, ttlMs = this.defaultTtl) {
    this.cache.set(key, {
      data,
      expiry: Date.now() + ttlMs,
    });
  }

  invalidate(pattern) {
    if (!pattern) {
      this.cache.clear();
      this.inFlight.clear();
      return;
    }
    for (const key of Array.from(this.cache.keys())) {
      if (key.includes(pattern)) {
        this.cache.delete(key);
      }
    }
    for (const key of Array.from(this.inFlight.keys())) {
      if (key.includes(pattern)) {
        this.inFlight.delete(key);
      }
    }
  }

  async getOrFetch(key, fetchFn, forceRefresh = false, ttlMs = this.defaultTtl) {
    if (!forceRefresh) {
      const cached = this.get(key);
      if (cached !== null) {
        return cached;
      }
      if (this.inFlight.has(key)) {
        return this.inFlight.get(key);
      }
    }

    const promise = (async () => {
      try {
        const freshData = await fetchFn();
        this.set(key, freshData, ttlMs);
        return freshData;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }
}

export const dataCache = new DataCache();

// Invalidation helpers for write operations
export const invalidateCustomerCache = () => {
  dataCache.invalidate("dashboard");
  dataCache.invalidate("privet");
  dataCache.invalidate("all_records");
  dataCache.invalidate("analytics");
  dataCache.invalidate("lockers_inventory");
  dataCache.invalidate("daily_snapshot");
};

export const invalidateLockerCache = () => {
  dataCache.invalidate("lockers");
  invalidateCustomerCache();
};

export const invalidateUnsecuredCache = () => {
  dataCache.invalidate("unsecured");
  dataCache.invalidate("all_records");
};

export const clearEntireCache = () => {
  dataCache.invalidate();
};

// // Expose to window so you can inspect it in Browser DevTools Console
// if (typeof window !== "undefined") {
//   window.__DATA_CACHE__ = dataCache;
// }
