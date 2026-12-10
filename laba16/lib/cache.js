// In-memory кэш для GET-запросов, TTL = 5 минут
const TTL_MS = 5 * 60 * 1000;
const store = new Map();

function cache(req, res, next) {
  if (req.method !== 'GET') return next();
  const key = req.originalUrl;
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) {
    res.set('X-Cache', 'HIT');
    return res.status(hit.status).json(hit.body);
  }
  res.set('X-Cache', 'MISS');
  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200) store.set(key, { body, status: 200, expires: Date.now() + TTL_MS });
    return origJson(body);
  };
  next();
}

const clearCache = () => store.clear();

module.exports = { cache, clearCache, TTL_MS };
