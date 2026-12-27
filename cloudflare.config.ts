import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'asari-website',
    compatibilityDate: '2026-12-26',
    assets: { notFoundHandling: '404-page' },
    domains: ['asari194617.com'],
    workersDev: false,
  },
});
