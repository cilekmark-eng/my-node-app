const config = require('../config');

class CacheService {
  constructor(ttlSeconds) {
    this.ttl = ttlSeconds * 1000;
    this.store = new Map();
    this.hits = 0;
    this.misses = 0;
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry || Date.now() > entry.expiresAt) {
      if (entry) {
        this.store.delete(key);
      }
      this.misses += 1;
      return undefined;
    }
    this.hits += 1;
    return entry.value;
  }

  set(key, value) {
    this.store.set(key, { value, expiresAt: Date.now() + this.ttl });
  }

  invalidate() {
    const size = this.store.size;
    this.store.clear();
    return size;
  }

  stats() {
    return { size: this.store.size, ttlSeconds: this.ttl / 1000, hits: this.hits, misses: this.misses };
  }
}

module.exports = new CacheService(config.cacheTtl);
