import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { App, loadRoute } from '../src/App';
import { pageHeadElements } from '../src/components/PageHead';
import {
  notFoundPage,
  pages,
  projectPage,
  siteURL,
} from '../src/content/pages';
import { projects } from '../src/content/projects';

const publicPages = [...Object.values(pages), ...projects.map(projectPage)];
export const pagePaths = publicPages.map(({ path }) => path);

// Resolve the lazy route modules before Vite closes its build-time module runner.
const initialRoutes = new Map(
  await Promise.all(
    pagePaths.map(async (path) => [path, await loadRoute(path)] as const),
  ),
);

export function renderPage(path?: string) {
  const location = path ?? '/404';
  const html = renderToString(
    <div id="root" data-prerendered-path={path}>
      <StaticRouter location={location}>
        <App initialRoute={initialRoutes.get(location)} />
      </StaticRouter>
    </div>,
  );
  const page =
    publicPages.find((candidate) => candidate.path === path) ?? notFoundPage;
  const metadata = renderToStaticMarkup(
    <>
      {pageHeadElements(page).map(({ tag, attributes, text }, key) =>
        createElement(tag, { ...attributes, 'data-page-head': '', key }, text),
      )}
    </>,
  );
  // React places automatic image preloads before the root element.
  const rootIndex = html.indexOf('<div id="root"');
  return {
    head: html.slice(0, rootIndex) + metadata,
    root: html.slice(rootIndex),
  };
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
