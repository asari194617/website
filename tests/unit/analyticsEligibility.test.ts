import { expect, it, vi } from 'vitest';
import worker from '../../worker/index';

const token = '0123456789abcdef0123456789abcdef';
const env = {
  ASSETS: { fetch: vi.fn(async () => new Response('site content')) },
  WEB_ANALYTICS_SITE_TOKEN: token,
};

const endpoint = 'https://asari194617.com/_analytics/config';

it('returns the public site token for an eligible visitor without caching it', async () => {
  const request = Object.assign(new Request(endpoint), {
    cf: { country: 'JP' },
  });
  const response = await worker.fetch(request, env);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.json()).toEqual({ token });
});

it.each(['DE', 'GB', 'CH', 'XX', 'T1', undefined])(
  'withholds the token for %s',
  async (country) => {
    const request = Object.assign(new Request(endpoint), { cf: { country } });
    expect((await worker.fetch(request, env)).status).toBe(204);
  },
);

it('withholds the token in preview and for methods other than GET', async () => {
  const requests = [
    new Request('http://localhost/_analytics/config'),
    new Request(endpoint, { method: 'POST' }),
  ];
  for (const request of requests) {
    const withCountry = Object.assign(request, { cf: { country: 'JP' } });
    expect((await worker.fetch(withCountry, env)).status).toBe(204);
  }
});

it('delegates other requests to the site assets', async () => {
  const request = new Request('https://asari194617.com/projects');
  expect(await (await worker.fetch(request, env)).text()).toBe('site content');
  expect(env.ASSETS.fetch).toHaveBeenCalledWith(request);
});
