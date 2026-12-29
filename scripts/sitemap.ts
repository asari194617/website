import type { Plugin } from 'vite';
import { projects } from '../src/content/projects.ts';

const sitemapFile = 'sitemap.xml';
const siteOrigin = 'https://asari194617.com';

export function sitemap(): Plugin {
  const paths = [
    '/',
    '/about',
    '/projects',
    '/writing',
    ...projects.map(({ slug }) => `/projects/${encodeURIComponent(slug)}`),
  ];
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map((path) => `  <url><loc>${siteOrigin}${path}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

  return {
    name: 'sitemap',
    applyToEnvironment: (environment) => environment.name === 'client',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (
          request.url?.split('?', 1)[0] !== `/${sitemapFile}` ||
          (request.method !== 'GET' && request.method !== 'HEAD')
        ) {
          next();
          return;
        }

        response.setHeader('Content-Type', 'application/xml; charset=utf-8');
        response.end(xml);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: sitemapFile, source: xml });
    },
  };
}
