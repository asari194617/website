import { expect, test } from '@playwright/test';
import { projects } from '../../src/content/projects';

test('serves crawler and agent discovery files as static assets', async ({
  request,
}) => {
  const [robots, sitemap, llms, catalog] = await Promise.all([
    request.get('/robots.txt'),
    request.get('/sitemap.xml'),
    request.get('/llms.txt'),
    request.get('/.well-known/ai-catalog.json'),
  ]);

  await expect(robots).toBeOK();
  expect(robots.headers()['content-type']).toMatch(/^text\/plain\b/);
  const robotsText = await robots.text();
  expect(robotsText).toContain(
    'User-agent: *\nContent-Signal: ai-train=no, search=yes, ai-input=no\n',
  );
  expect(robotsText).toMatch(
    /^Sitemap: https:\/\/asari194617\.com\/sitemap\.xml$/m,
  );

  await expect(sitemap).toBeOK();
  expect(sitemap.headers()['content-type']).toMatch(
    /^(?:application|text)\/xml\b/,
  );
  const xml = await sitemap.text();
  expect(xml).toContain(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  );
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  expect(urls).toEqual([
    'https://asari194617.com/',
    'https://asari194617.com/about',
    'https://asari194617.com/projects',
    'https://asari194617.com/writing',
    ...projects.map(({ slug }) => `https://asari194617.com/projects/${slug}`),
  ]);

  await expect(llms).toBeOK();
  expect(llms.headers()['content-type']).toMatch(/^text\/plain\b/);
  expect(await llms.text()).toMatch(/^# asari\s*$/m);

  await expect(catalog).toBeOK();
  expect(await catalog.json()).toMatchObject({
    entries: [{ url: 'https://api.asari194617.com/v1/publications' }],
  });
});
