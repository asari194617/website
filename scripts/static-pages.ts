import type { Plugin } from 'vite';
import { sitePagePaths } from './site-paths.ts';

export function staticPages(): Plugin {
  return {
    name: 'static-pages',
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') {
        this.error(
          'Expected Vite to build index.html before emitting page assets.',
        );
      }

      for (const path of sitePagePaths) {
        if (path === '/') continue;
        this.emitFile({
          type: 'asset',
          fileName: `${path.slice(1)}.html`,
          source: index.source,
        });
      }
    },
  };
}
