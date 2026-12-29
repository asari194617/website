import { bindings, defineConfig } from 'cf/config';
import { agentRoutes, wellKnownDirectoryPaths } from './worker/agent-config.ts';

export default defineConfig({
  worker: {
    name: 'asari-website',
    compatibilityDate: '2026-12-26',
    entrypoint: './worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: [
        '/_analytics/config',
        '/',
        '/about',
        '/about/',
        '/projects',
        '/projects/*',
        '/writing',
        '/writing/',
        ...wellKnownDirectoryPaths,
        ...agentRoutes,
      ],
    },
    env: {
      ASSETS: { type: 'assets' },
      WEB_ANALYTICS_SITE_TOKEN: bindings.text(
        '289897bf816e44e08c416a8f468f6e2c',
      ),
    },
    domains: ['asari194617.com'],
    workersDev: false,
  },
});
