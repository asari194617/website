import { expect, test } from '@playwright/test';
import {
  pages,
  projectPage,
  shareImage,
  siteURL,
} from '../../src/content/pages';
import { projects } from '../../src/content/projects';

const publicPages = [...Object.values(pages), ...projects.map(projectPage)];

for (const { path, title, description } of publicPages) {
  test(`serves ${path} and its share metadata without JavaScript`, async ({
    page,
  }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    expect(new URL(page.url()).pathname).toBe(path);
    const pageTitle = path === '/' ? 'asari' : `${title} | asari`;
    await expect(
      page.getByRole('heading', { name: title, level: 1 }),
    ).toBeVisible();
    await expect(page).toHaveTitle(pageTitle);
    await expect(page.locator('.header-inner')).toHaveCSS('display', 'flex');
    for (const avatar of await page
      .locator('.wordmark-avatar, .hero-avatar')
      .all()) {
      await expect
        .poll(() =>
          avatar.evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBeGreaterThan(0);
      await expect(avatar).toHaveAttribute('src', /^\/assets\/asari-avatar-/);
    }
    await expect(page.locator('meta[name=description]')).toHaveAttribute(
      'content',
      description,
    );
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      siteURL(path),
    );

    const openGraph = {
      title: pageTitle,
      description,
      url: siteURL(path),
      type: 'website',
      image: siteURL(shareImage),
    };
    for (const [property, content] of Object.entries(openGraph)) {
      await expect(
        page.locator(`meta[property="og:${property}"]`),
      ).toHaveAttribute('content', content);
    }
  });
}

test('lists every public canonical URL in the sitemap', async ({ request }) => {
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  const locations = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(
    ([, url]) => url,
  );
  expect(locations).toEqual(publicPages.map(({ path }) => siteURL(path)));
});

test('serves the prerendered 404 for an unknown project slug', async ({
  page,
}) => {
  const response = await page.goto('/projects/unknown');
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません', level: 1 }),
  ).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute(
    'content',
    'noindex',
  );
  await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
  await page.getByRole('link', { name: 'ホームへ戻る' }).click();
  await expect(page).toHaveTitle('asari');
});

test('shows bundled articles even without JavaScript or the API', async ({
  page,
}) => {
  await page.goto('/writing');
  await expect(
    page.getByRole('link', { name: /宿題と日直を管理するWebサービスを作った/ }),
  ).toBeVisible();
});

test.describe('with JavaScript', () => {
  test.use({ javaScriptEnabled: true });

  test('hydrates a prerendered project and keeps the head in sync with navigation', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    let documentRequests = 0;
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('request', (request) => {
      if (request.isNavigationRequest()) documentRequests++;
    });

    const response = await page.goto('/projects/eventapo');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('イベント管理サービス | asari');
    await page
      .getByRole('navigation', { name: 'メイン' })
      .getByRole('link', { name: 'About' })
      .click();
    await expect(page).toHaveTitle('About | asari');
    const canonical = page.locator('link[rel=canonical]');
    await expect(canonical).toHaveAttribute('href', siteURL('/about'));

    await page.goBack();
    await expect(page).toHaveTitle('イベント管理サービス | asari');
    await expect(canonical).toHaveAttribute(
      'href',
      siteURL('/projects/eventapo'),
    );
    expect(documentRequests).toBe(1);
    expect(pageErrors).toEqual([]);
  });
});
