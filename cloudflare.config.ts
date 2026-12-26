import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'asari-website',
    compatibilityDate: '2026-12-26',
    assets: { notFoundHandling: 'single-page-application' },
    domains: ['asari194617.com'],
    workersDev: false,
  },
});
