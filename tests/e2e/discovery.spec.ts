import { expect, test } from '@playwright/test';

test('serves crawler and agent discovery files as static assets', async ({
  request,
}) => {
  const [robots, llms, catalog] = await Promise.all([
    request.get('/robots.txt'),
    request.get('/llms.txt'),
    request.get('/.well-known/ai-catalog.json'),
  ]);

  await expect(robots).toBeOK();
  expect(robots.headers()['content-type']).toMatch(/^text\/plain\b/);
  expect(await robots.text()).toMatch(/^User-agent: \*\s*$/m);

  await expect(llms).toBeOK();
  expect(llms.headers()['content-type']).toMatch(/^text\/plain\b/);
  expect(await llms.text()).toMatch(/^# asari\s*$/m);

  await expect(catalog).toBeOK();
  expect(await catalog.json()).toMatchObject({
    entries: [{ url: 'https://api.asari194617.com/v1/publications' }],
  });
});
