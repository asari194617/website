import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllEnvs());

it.each([
  [true, '/v1/publications'],
  [false, 'https://api.asari194617.com/v1/publications'],
])('resolves the publication endpoint with DEV=%s', async (dev, endpoint) => {
  vi.resetModules();
  vi.stubEnv('DEV', dev);
  const { publicationsURL } = await import('../../src/model/usePublications');
  expect(publicationsURL).toBe(endpoint);
});
