import { fileURLToPath } from 'node:url';
import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { createInstrumenter } from 'istanbul-lib-instrument';
import { defineConfig, type Plugin } from 'vite';
import { agentDiscovery } from './scripts/agent-discovery.ts';
import { inlineSiteCss } from './scripts/inline-site-css.ts';
import { sitePagePaths } from './scripts/site-paths.ts';
import { sitemap } from './scripts/sitemap.ts';
import { staticPages } from './scripts/static-pages.ts';
import { webAnalyticsAsset } from './scripts/web-analytics-asset.ts';
import { agentRoutes } from './worker/agent-config.ts';

const workerFirstPaths = [
  ...sitePagePaths,
  ...sitePagePaths.filter((path) => path !== '/').map((path) => `${path}/`),
  ...agentRoutes,
  '/_analytics/config',
];

function browserCoverage(): Plugin {
  const source = fileURLToPath(new URL('./src/', import.meta.url));
  const instrumenter = createInstrumenter({
    esModules: true,
    produceSourceMap: true,
  });

  return {
    name: 'browser-coverage',
    enforce: 'post',
    transform(code, id) {
      if (
        !id.startsWith(source) ||
        !/\.(tsx|ts)$/.test(id) ||
        id.includes('.stories.')
      )
        return;
      // Istanbul's declaration types the source map version as a string.
      type IstanbulMap = Parameters<typeof instrumenter.instrumentSync>[2];
      const inputMap = this.getCombinedSourcemap() as unknown as IstanbulMap;
      const instrumented = instrumenter.instrumentSync(code, id, inputMap);
      return {
        code: instrumented,
        map: JSON.stringify(instrumenter.lastSourceMap()),
      };
    },
  };
}

export default defineConfig(({ command, isPreview, mode }) => {
  const e2e = mode === 'e2e';
  const dev = command === 'serve' && !isPreview;
  return {
    plugins: [
      react(),
      e2e
        ? browserCoverage()
        : cloudflare({
            config: (config) => ({
              ...config,
              worker: {
                ...config.worker,
                assets: {
                  ...config.worker.assets,
                  runWorkerFirst: workerFirstPaths,
                },
              },
            }),
          }),
      inlineSiteCss(),
      staticPages(),
      agentDiscovery(),
      sitemap(),
      webAnalyticsAsset(),
    ],
    resolve: {
      alias:
        command === 'build'
          ? {
              'react-dom/client': 'preact/compat/client',
              'react-dom': 'preact/compat',
              'react/jsx-runtime': 'preact/jsx-runtime',
              'react/jsx-dev-runtime': 'preact/jsx-dev-runtime',
              react: 'preact/compat',
            }
          : undefined,
    },
    server: dev
      ? { proxy: { '^/v1/publications(?:[?]|$)': 'http://127.0.0.1:18082' } }
      : undefined,
    build: e2e ? { sourcemap: true, outDir: 'dist-e2e' } : undefined,
  };
});
