import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport, type Plugin } from 'vite';

export function prerenderPages(): Plugin {
  return {
    name: 'prerender-pages',
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    generateBundle: {
      order: 'post',
      async handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset' || typeof index.source !== 'string') {
          this.error('The prerender build requires Vite’s bundled index.html.');
        }

        const template = index.source;
        if (
          !template.includes('<!--page-head-->') ||
          !template.includes('<div id="root"></div>')
        ) {
          this.error(
            'The prerender build requires the page head and empty root in index.html.',
          );
        }
        const entry = fileURLToPath(
          new URL('./render-pages.tsx', import.meta.url),
        );
        const clientAssets = new Map<string, string>();
        for (const output of Object.values(bundle)) {
          if (output.type !== 'asset') continue;
          for (const source of output.originalFileNames) {
            clientAssets.set(resolve(source), `/${output.fileName}`);
          }
        }
        const { module } = await runnerImport<typeof import('./render-pages')>(
          entry,
          {
            mode: 'production',
            plugins: [
              {
                name: 'prerender-client-assets',
                enforce: 'pre',
                load(id) {
                  const assetURL = clientAssets.get(id.split('?', 1)[0]);
                  if (assetURL)
                    return `export default ${JSON.stringify(assetURL)}`;
                },
              },
            ],
          },
        );

        const renderHTML = (path?: string) => {
          const { head, root } = module.renderPage(path);
          return template
            .replace('<!--page-head-->', () => head)
            .replace('<div id="root"></div>', () => root);
        };

        index.source = renderHTML('/');
        for (const path of module.pagePaths) {
          if (path === '/') continue;
          this.emitFile({
            type: 'asset',
            fileName: `${path.slice(1)}.html`,
            source: renderHTML(path),
          });
        }
        this.emitFile({
          type: 'asset',
          fileName: '404.html',
          source: renderHTML(),
        });
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: module.renderSitemap(),
        });
      },
    },
  };
}
