import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';

export function inlineSiteCss(): Plugin {
  return {
    name: 'inline-site-css',
    apply: 'build',
    applyToEnvironment: (environment) => environment.name === 'client',
    enforce: 'post',
    async generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset' || typeof index.source !== 'string') {
        this.error('Expected the built index.html to inline its stylesheet.');
      }

      const styleHashes = new Set<string>();
      index.source = index.source.replace(
        /<link rel="stylesheet"(?: crossorigin)? href="\/(assets\/[^"/]+\.css)">/g,
        (_, filename: string) => {
          const asset = bundle[filename];
          if (asset?.type !== 'asset') {
            this.error(
              `Missing stylesheet ${filename} referenced by index.html.`,
            );
          }
          const css = Buffer.from(asset.source)
            .toString('utf8')
            .replace(/\r\n?/g, '\n');
          if (/<\/style/i.test(css)) {
            this.error(`Cannot inline ${filename} with an HTML style end tag.`);
          }
          styleHashes.add(
            `'sha256-${createHash('sha256').update(css).digest('base64')}'`,
          );
          return `<style>${css}</style>`;
        },
      );
      if (styleHashes.size === 0) {
        this.error('Expected a Vite stylesheet link in index.html.');
      }

      const headers = await readFile(
        new URL('../public/_headers', import.meta.url),
        'utf8',
      );
      const styleSource =
        /(^ +Content-Security-Policy: [^\r\n]*; style-src 'self')(?=;|$)/m;
      if (!styleSource.test(headers)) {
        this.error("Expected style-src 'self' in public/_headers.");
      }
      this.emitFile({
        type: 'asset',
        fileName: '_headers',
        source: headers.replace(
          styleSource,
          (directive) => `${directive} ${[...styleHashes].join(' ')}`,
        ),
      });
    },
  };
}
