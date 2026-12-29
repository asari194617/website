import { readFile } from 'node:fs/promises';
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
  // Vite preview does not apply Cloudflare's _headers rules.
  const headers = await readFile('dist-e2e/_headers', 'utf8');
  expect(headers).toMatch(
    /^\/llms\.txt\r?\n +Content-Type: text\/plain; charset=utf-8$/m,
  );
  const llmsText = await llms.text();
  expect(llmsText).toMatch(/^# asari\s*$/m);
  expect(llmsText).toContain('Web エンジニア');
  expect(
    llmsText.split('\n').filter((line) => line.includes('受賞歴')),
  ).toEqual([expect.stringContaining('(https://asari194617.com/about)')]);

  await expect(catalog).toBeOK();
  expect((await catalog.json()).entries).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        url: 'https://api.asari194617.com/v1/publications',
      }),
      expect.objectContaining({
        type: 'application/mcp-server-card+json',
        url: 'https://asari194617.com/mcp/server-card',
      }),
    ]),
  );
});

test('publishes the API catalog and agent cards with the site build', async ({
  request,
}) => {
  const [catalog, openapi, card, skillIndex, poppy] = await Promise.all([
    request.get('/.well-known/api-catalog'),
    request.get('/openapi.json'),
    request.get('/.well-known/agent-card.json'),
    request.get('/.well-known/agent-skills/index.json'),
    request.get('/.well-known/poppy.json'),
  ]);
  for (const response of [catalog, openapi, card, skillIndex, poppy]) {
    await expect(response).toBeOK();
  }
  expect((await catalog.json()).linkset).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        anchor: 'https://api.asari194617.com/v1/publications',
        status: [{ href: 'https://api.asari194617.com/healthz' }],
      }),
    ]),
  );
  expect((await openapi.json()).paths['/v1/publications'].servers).toEqual([
    { url: 'https://api.asari194617.com' },
  ]);
  expect(await poppy.json()).toEqual({
    protocol_version: '1.0',
    organization: { name: 'asari', domain: 'asari194617.com' },
    web: {},
  });
  expect((await card.json()).supportedInterfaces[0].url).toBe(
    'https://asari194617.com/a2a',
  );
  expect((await skillIndex.json()).skills[0].digest).toMatch(
    /^sha256:[a-f0-9]{64}$/,
  );
});
