async function loadWebAnalytics() {
  // Keep automatic injection as a fallback until the zone rule is in place.
  if (document.querySelector('script[data-cf-beacon]')) return;

  try {
    const response = await fetch('/_analytics/config', { priority: 'low' });
    if (response.status !== 200) return;
    const { token } = await response.json();
    if (typeof token !== 'string' || !/^[a-f0-9]{32}$/i.test(token)) return;

    const beacon = document.createElement('script');
    beacon.type = 'module';
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.fetchPriority = 'low';
    beacon.dataset.cfBeacon = JSON.stringify({ token });
    document.head.append(beacon);
  } catch {
    // Analytics is optional when the config request fails.
  }
}

export function loadAnalyticsAfterPaint() {
  if (!globalThis.PerformanceObserver?.supportedEntryTypes.includes('paint')) {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => void loadWebAnalytics());
    });
    return;
  }

  const observer = new PerformanceObserver((entries) => {
    if (entries.getEntriesByName('first-contentful-paint').length === 0) return;
    observer.disconnect();
    void loadWebAnalytics();
  });
  observer.observe({ type: 'paint', buffered: true });
}
