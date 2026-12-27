import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { App } from '../src/App';
import { pages, projectPage, siteURL } from '../src/content/pages';
import { projects } from '../src/content/projects';

export const pagePaths = [
  ...Object.values(pages).map(({ path }) => path),
  ...projects.map((project) => projectPage(project).path),
];

export function renderPage(path?: string) {
  // React hoists document metadata and image preloads ahead of the root.
  const html = renderToString(
    <div id="root" data-prerendered-path={path}>
      <StaticRouter location={path ?? '/404'}>
        <App />
      </StaticRouter>
    </div>,
  );
  const rootIndex = html.indexOf('<div id="root"');
  return { head: html.slice(0, rootIndex), root: html.slice(rootIndex) };
}

export function renderSitemap() {
  const urls = pagePaths.map(
    (path) => `  <url><loc>${siteURL(path)}</loc></url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
