import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

const moduleId = 'virtual:cloudflare-web-analytics';
const virtualId = `\0${moduleId}`;
const cdnURL = 'https://static.cloudflareinsights.com/beacon.min.js';

export function webAnalyticsAsset(): Plugin {
  return {
    name: 'web-analytics-asset',
    resolveId(id) {
      if (id === moduleId) return virtualId;
    },
    async load(id) {
      if (id !== virtualId) return;

      const exports = `export const beaconCDN = ${JSON.stringify(cdnURL)};`;
      const externalOnly = `${exports} export const cachedBeacon = null;`;
      const { command, mode } = this.environment.config;
      if (command !== 'build') return externalOnly;

      let bytes: Uint8Array;
      if (mode === 'e2e') {
        bytes = Buffer.from('/* Web Analytics test beacon */\n');
      } else {
        try {
          const response = await fetch(cdnURL, {
            redirect: 'error',
            signal: AbortSignal.timeout(5000),
          });
          const contentType = response.headers.get('content-type') ?? '';
          if (
            !response.ok ||
            !/^(?:text|application)\/javascript\b/i.test(contentType)
          ) {
            throw new Error(
              `unexpected response (HTTP ${response.status}, ${contentType})`,
            );
          }
          bytes = new Uint8Array(await response.arrayBuffer());
          if (bytes.length === 0) throw new Error('empty script');
        } catch (error) {
          this.warn(
            `Could not cache the Cloudflare Web Analytics beacon: ${error}. Using the official CDN.`,
          );
          return externalOnly;
        }
      }

      const digest = createHash('sha256').update(bytes).digest();
      const filename = `assets/cloudflare-beacon-${digest.toString('hex')}.js`;
      this.emitFile({ type: 'asset', fileName: filename, source: bytes });
      return `${exports} export const cachedBeacon = ${JSON.stringify({
        src: `/${filename}`,
        integrity: `sha256-${digest.toString('base64')}`,
      })};`;
    },
  };
}
