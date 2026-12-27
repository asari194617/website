import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('serves the initial styles inline with matching CSP hashes', async ({
  request,
}) => {
  const response = await request.get('/');
  await expect(response).toBeOK();
  const html = await response.text();
  expect(html).not.toMatch(/<link\b[^>]*\brel="stylesheet"/);

  const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(
    ([, css]) => css,
  );
  expect(styles.join('\n')).toContain('.site-header');
  const headers = await readFile('dist-e2e/_headers', 'utf8');
  const stylePolicy = headers.match(/\bstyle-src ([^;\r\n]+)/)?.[1];
  const styleHashes = styles.map(
    (css) => `'sha256-${createHash('sha256').update(css).digest('base64')}'`,
  );
  expect(stylePolicy?.split(' ')).toEqual(["'self'", ...new Set(styleHashes)]);
});
