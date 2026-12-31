import { afterEach, describe, expect, it, vi } from 'vitest';
import { projects } from '../../src/content/projects';
import { publications } from '../../src/content/writing';
import worker from '../../worker/index';

const origin = 'https://asari194617.com';
const site = {
  ASSETS: {
    fetch: vi.fn(async (request: Request) => {
      const { pathname } = new URL(request.url);
      if (pathname === '/robots.txt') {
        return new Response('User-agent: *', {
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      if (pathname !== '/' && pathname !== '/about') {
        return new Response(null, { status: 404 });
      }

      return new Response(
        request.method === 'HEAD' ? null : '<!doctype html>',
        {
          headers: {
            'Content-Type': 'text/html',
            Vary: 'Accept-Encoding',
            ETag: '"about-page"',
          },
        },
      );
    }),
  },
  WEB_ANALYTICS_SITE_TOKEN: 'test',
};

function requestPage(path: string, accept?: string, method = 'GET') {
  const headers = accept === undefined ? undefined : { Accept: accept };
  return worker.fetch(new Request(origin + path, { headers, method }), site);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  site.ASSETS.fetch.mockClear();
});

describe('page negotiation', () => {
  const pages = [
    ['/', '# asari'],
    ['/about/', '# About'],
    ['/%61BOUT//', '# About'],
    ['/projects', '# Projects'],
    ['/writing', '# Writing & Talks'],
    ...projects.map(({ slug, title }) => [`/projects/${slug}`, `# ${title}`]),
    ['/PROJECTS/t%61skly', '# 課題・日直管理サービス'],
  ];

  it.each(pages)(
    'serves page-specific Markdown at %s',
    async (path, heading) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockRejectedValue(new Error('Unavailable')),
      );
      const response = await requestPage(
        path,
        'TEXT/Markdown; q=0.8, text/html',
      );

      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe(
        'text/markdown; charset=utf-8',
      );
      expect(response.headers.get('Vary')).toBe('Accept');
      const body = await response.text();
      expect(body).toMatch(/^---\nagent:\n/);
      expect(body.split('\n')).toContain(heading);
      expect(response.headers.get('Link')).toContain('rel="api-catalog"');
      expect(body).toContain('https://');
      expect(body).not.toMatch(/<(html|script|style)\b/i);
      expect(site.ASSETS.fetch).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, 'text/html', '*/*', 'text/markdown;q=0, */*'])(
    'serves HTML and preserves Vary for Accept %s',
    async (accept) => {
      vi.stubEnv('DEV', false);
      const response = await requestPage('/about', accept);
      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/html');
      expect(response.headers.get('Vary')).toBe('Accept-Encoding, Accept');
      expect(response.headers.get('Link')).toContain('rel="api-catalog"');
      expect(await response.text()).toBe('<!doctype html>');
      const [assetRequest] = site.ASSETS.fetch.mock.calls[0];
      expect(new URL(assetRequest.url).pathname).toBe('/about');
    },
  );

  it('serves the index HTML for a development page request', async () => {
    vi.stubEnv('DEV', true);

    const response = await requestPage('/about', 'text/html');

    expect(response.status).toBe(200);
    const [assetRequest] = site.ASSETS.fetch.mock.calls[0];
    expect(new URL(assetRequest.url).pathname).toBe('/');
  });

  it.each(['/blog/about-this-site', '/projects/nonexistent', '/not-found'])(
    'passes through the asset 404 for browser requests to %s',
    async (path) => {
      for (const method of ['GET', 'HEAD']) {
        const asset = new Response(method === 'HEAD' ? null : 'Not Found', {
          status: 404,
          headers: { 'Content-Type': 'text/plain' },
        });
        site.ASSETS.fetch.mockResolvedValueOnce(asset);

        expect(await requestPage(path, 'text/html', method)).toBe(asset);
      }

      expect(site.ASSETS.fetch).toHaveBeenCalledTimes(2);
      for (const [request] of site.ASSETS.fetch.mock.calls) {
        expect(new URL(request.url).pathname).toBe(path);
      }
    },
  );

  it('returns an asset 404 for a missing script', async () => {
    const response = await requestPage('/assets/nonexistent.js', '*/*');
    expect(response.status).toBe(404);
    expect(site.ASSETS.fetch).toHaveBeenCalledTimes(1);
  });

  it('returns Markdown headers on HEAD without fetching article content', async () => {
    const archiveFetch = vi.fn();
    vi.stubGlobal('fetch', archiveFetch);

    const response = await requestPage('/writing', 'text/markdown', 'HEAD');

    expect(response.headers.get('Content-Type')).toBe(
      'text/markdown; charset=utf-8',
    );
    expect(response.headers.get('Vary')).toBe('Accept');
    expect(await response.text()).toBe('');
    expect(archiveFetch).not.toHaveBeenCalled();
  });

  it('includes publications from the live archive and the bundled list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          items: [
            {
              title: '記事 [参考]',
              source: 'Qiita',
              kind: '記事',
              date: '2026-12-25',
              url: 'https://example.com/article(1)',
            },
          ],
        }),
      ),
    );

    const response = await requestPage('/writing', 'text/markdown');
    const body = await response.text();

    expect(body).toContain(
      '[記事 \\[参考\\]](https://example.com/article%281%29)',
    );
    expect(body).toContain('宿題と日直を管理するWebサービスを作った');
  });

  it('shows a renamed Qiita article once in the published Markdown', async () => {
    const original = publications[2];
    const article = { ...original, title: '改題後の記事タイトル' };
    vi.stubGlobal('fetch', async () => Response.json({ items: [article] }));
    const response = await requestPage('/writing', 'text/markdown');
    const body = await response.text();
    expect(body).toContain(`[${article.title}](${original.url})`);
    expect(body).not.toContain(original.title);
  });

  it('passes through static files and analytics requests', async () => {
    const robots = await requestPage('/robots.txt', 'text/markdown');
    expect(robots.headers.get('Content-Type')).toBe('text/plain');
    expect(robots.headers.get('Vary')).toBeNull();
    expect(await robots.text()).toBe('User-agent: *');

    const analytics = await requestPage('/_analytics/config', 'text/markdown');
    expect(analytics.status).toBe(204);
    expect(analytics.headers.get('Cache-Control')).toBe('private, no-store');
  });
});
