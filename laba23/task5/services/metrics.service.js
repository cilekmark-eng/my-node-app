class MetricsService {
  constructor() {
    this.startedAt = Date.now();
    this.requests = 0;
    this.errors = 0;
    this.totalDuration = 0;
    this.byRoute = {};
  }

  record(method, route, status, duration) {
    this.requests += 1;
    this.totalDuration += duration;
    if (status >= 400) {
      this.errors += 1;
    }
    const key = method + ' ' + route;
    if (!this.byRoute[key]) {
      this.byRoute[key] = { count: 0, totalDuration: 0 };
    }
    this.byRoute[key].count += 1;
    this.byRoute[key].totalDuration += duration;
  }

  snapshot() {
    const routes = {};
    for (const [key, value] of Object.entries(this.byRoute)) {
      routes[key] = { count: value.count, averageMs: Number((value.totalDuration / value.count).toFixed(2)) };
    }
    return {
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
      requests: this.requests,
      errors: this.errors,
      averageMs: this.requests ? Number((this.totalDuration / this.requests).toFixed(2)) : 0,
      byRoute: routes,
    };
  }
}

module.exports = new MetricsService();
