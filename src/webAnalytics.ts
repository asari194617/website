import { beaconCDN, cachedBeacon } from 'virtual:cloudflare-web-analytics';

function insertBeacon(configuration: string, asset = cachedBeacon) {
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = asset?.src ?? beaconCDN;
  beacon.fetchPriority = 'low';
  beacon.dataset.cfBeacon = configuration;

  if (asset) {
    beacon.integrity = asset.integrity;
    beacon.addEventListener(
      'error',
      () => {
        beacon.remove();
        insertBeacon(configuration, null);
      },
      { once: true },
    );
  }
  document.head.append(beacon);
}

async function loadWebAnalytics() {
  // Keep automatic injection as a fallback until the zone rule is in place.
  if (document.querySelector('script[data-cf-beacon]')) return;

  try {
    const response = await fetch('/_analytics/config', { priority: 'low' });
    if (response.status !== 200) return;
    const { token } = await response.json();
    if (typeof token !== 'string' || !/^[a-f0-9]{32}$/i.test(token)) return;

    // Use the same proxied-site settings as Cloudflare's automatic snippet.
    insertBeacon(JSON.stringify({ token, version: '2024.11.0', r: 1, spa: 2 }));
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
