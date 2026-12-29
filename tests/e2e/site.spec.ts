import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { publications } from '../../src/content/writing';

const apiURL = 'https://api.asari194617.com/v1/publications';
const beaconCDN = 'https://static.cloudflareinsights.com/beacon.min.js';
const cachedBeaconPath = /\/assets\/cloudflare-beacon-[0-9a-f]{64}\.js$/;
const webAnalyticsToken = '0123456789abcdef0123456789abcdef';

async function expectAvatarVariant(avatar: Locator, width: number) {
  await expect
    .poll(() =>
      avatar.evaluate((image: HTMLImageElement) =>
        image.naturalWidth > 0 ? image.currentSrc : '',
      ),
    )
    .toMatch(new RegExp(`asari-avatar-${width}-[^/]+\\.webp$`));
}

test.beforeEach(async ({ page }) => {
  await page.route(apiURL, (route) =>
    route.fulfill({
      json: {
        items: [
          {
            title: '以前に公開した記事',
            source: 'Qiita',
            kind: '記事',
            date: '2024-01-20',
            url: 'https://qiita.com/asari194617/items/older',
          },
        ],
      },
    }),
  );
});

async function recordCoverage(page: Page, testInfo: TestInfo, suffix = '') {
  const testTitle = testInfo.titlePath.join(' › ');
  if (page.isClosed()) {
    throw new Error(`No browser coverage for "${testTitle}": page was closed`);
  }
  const coverage = await page.evaluate(
    () => (window as Window & { __coverage__?: object }).__coverage__,
  );
  if (!coverage || Object.keys(coverage).length === 0) {
    throw new Error(`No browser coverage for "${testTitle}" at ${page.url()}`);
  }
  await mkdir('coverage/e2e/parts', { recursive: true });
  await writeFile(
    `coverage/e2e/parts/${testInfo.testId}${suffix}.json`,
    JSON.stringify(coverage),
  );
}

test.afterEach(({ page }, testInfo) => recordCoverage(page, testInfo));

test('starts Cloudflare Web Analytics after the first paint', async ({
  page,
}) => {
  await page.route('**/_analytics/config', (route) =>
    route.fulfill({ json: { token: webAnalyticsToken } }),
  );

  const beaconResponse = page.waitForResponse(cachedBeaconPath);
  await page.goto('/');
  const response = await beaconResponse;
  expect(response.ok()).toBe(true);
  const url = new URL(response.url());
  const digest = createHash('sha256')
    .update(await response.body())
    .digest();
  expect(url.origin).toBe(new URL(page.url()).origin);
  expect(url.pathname).toBe(
    `/assets/cloudflare-beacon-${digest.toString('hex')}.js`,
  );

  const beacon = page.locator('script[data-cf-beacon]');
  await expect(beacon).toHaveCount(1);
  await expect(beacon).toHaveAttribute(
    'data-cf-beacon',
    JSON.stringify({
      token: webAnalyticsToken,
      version: '2024.11.0',
      r: 1,
      spa: 2,
    }),
  );
  await expect(beacon).toHaveAttribute('fetchpriority', 'low');
  await expect(beacon).toHaveAttribute(
    'integrity',
    `sha256-${digest.toString('base64')}`,
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const [paint] = performance.getEntriesByName('first-contentful-paint');
        const [config] = performance.getEntriesByName(
          new URL('/_analytics/config', location.href).href,
        );
        return paint && config && config.startTime >= paint.startTime;
      }),
    )
    .toBe(true);
});

test('uses the official CDN if the cached Web Analytics beacon fails', async ({
  page,
}) => {
  await page.route('**/_analytics/config', (route) =>
    route.fulfill({ json: { token: webAnalyticsToken } }),
  );
  await page.route(cachedBeaconPath, (route) => route.abort());
  await page.route(beaconCDN, (route) =>
    route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      contentType: 'text/javascript',
      body: '',
    }),
  );

  const response = page.waitForResponse(beaconCDN);
  await page.goto('/');
  expect((await response).ok()).toBe(true);
  const beacon = page.locator('script[data-cf-beacon]');
  await expect(beacon).toHaveCount(1);
  await expect(beacon).toHaveAttribute('src', beaconCDN);
  await expect(beacon).toHaveAttribute('fetchpriority', 'low');
});

test('limits the home font download even after new Japanese articles arrive', async ({
  page,
}, testInfo) => {
  const titles = [
    'AIがAudacityを扱えるよう、CLIとMCPサーバーを作った',
    '既存のユーザーを残したまま認証基盤を分離した',
    'さくらインターネットのインターンに参加した 𠮷',
  ];
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(apiURL, async (route) => {
    await pending;
    await route.fulfill({
      json: {
        items: titles.map((title, index) => ({
          title,
          source: 'Qiita',
          kind: '記事',
          date: '2026-12-25',
          url: `https://qiita.com/asari194617/items/font-test-${index}`,
        })),
      },
    });
  });

  const japaneseFonts = () =>
    page.evaluate(async () => {
      await document.fonts.ready;
      return (
        performance.getEntriesByType('resource') as PerformanceResourceTiming[]
      )
        .filter(({ name }) => {
          const url = new URL(name);
          return (
            url.origin === location.origin &&
            url.pathname.includes('/noto-sans-jp-')
          );
        })
        .map(({ name, transferSize }) => ({
          file: new URL(name).pathname.split('/').at(-1),
          transferSize,
        }));
    });
  const byteCount = (fonts: Awaited<ReturnType<typeof japaneseFonts>>) =>
    fonts.reduce((sum, font) => sum + font.transferSize, 0);

  try {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: '課題・日直管理サービス' }),
    ).toBeVisible();
    const initial = await japaneseFonts();
    expect(initial).toEqual([
      {
        file: expect.stringContaining('noto-sans-jp-home'),
        transferSize: expect.any(Number),
      },
    ]);
    expect(byteCount(initial)).toBeGreaterThan(0);
    expect(byteCount(initial)).toBeLessThan(80_000);

    release();
    for (const title of titles) {
      await expect(page.getByText(title, { exact: true })).toBeVisible();
    }
    const withArticles = await japaneseFonts();
    expect(withArticles).toEqual(initial);

    await page.getByRole('link', { name: 'About', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: '参加した技術イベント' }),
    ).toBeVisible();
    const withAbout = await japaneseFonts();
    expect(byteCount(withAbout)).toBeGreaterThan(byteCount(withArticles));
    expect(
      withAbout.filter(({ file }) => file?.includes('noto-sans-jp-home')),
    ).toHaveLength(1);

    await testInfo.attach('Japanese font transfer sizes', {
      body: JSON.stringify({ initial, withArticles, withAbout }, null, 2),
      contentType: 'application/json',
    });
  } finally {
    release();
  }
});

test('reads the homepage, project index and every case study', async ({
  page,
}) => {
  const fonts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fonts.push(request.url());
  });
  await page.goto('/');
  await expect(page).toHaveTitle('asari');
  await expect(page.locator('meta[name=description]')).toHaveAttribute(
    'content',
    'A web engineer',
  );
  await expect(
    page.getByRole('heading', { name: 'asari', exact: true }),
  ).toBeVisible();
  const avatar = page.getByRole('img', { name: 'asariのプロフィールアイコン' });
  await expect(avatar).toBeVisible();
  await expectAvatarVariant(avatar, 160);
  await expect(avatar).toHaveCSS('border-radius', '50%');
  await expect(
    page.getByText('Go・TypeScript を中心に', { exact: false }),
  ).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  const fontURLs = fonts.map((url) => new URL(url));
  expect(
    fontURLs.some(({ pathname }) => pathname.includes('inter-latin')),
  ).toBe(true);
  expect(
    fontURLs.some(({ pathname }) => pathname.includes('noto-sans-jp')),
  ).toBe(true);
  expect(
    fontURLs.every(({ origin }) => origin === new URL(page.url()).origin),
  ).toBe(true);
  const featured = page.getByRole('region', { name: 'Projects' });
  await expect(featured.getByRole('listitem')).toHaveCount(3);
  await expect(featured.getByText('2分26秒', { exact: true })).toHaveCount(0);
  const publicationTitle = page
    .getByRole('region', { name: 'Writing & Talks' })
    .locator('strong')
    .first();
  await expect(
    featured.getByRole('link', { name: '課題・日直管理サービス' }),
  ).toHaveCSS(
    'font-size',
    await publicationTitle.evaluate(
      (title) => getComputedStyle(title).fontSize,
    ),
  );
  await expect(
    page
      .getByRole('banner')
      .getByRole('navigation', { name: 'ソーシャルリンク' }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole('contentinfo')
      .getByRole('navigation', { name: 'ソーシャルリンク' })
      .getByRole('link'),
  ).toHaveCount(4);
  await page
    .getByRole('link', { name: '課題・日直管理サービス', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: '課題・日直管理サービス', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(/23分47秒から2分26秒/)).toBeVisible();
  await expect(page.locator('meta[name=description]')).toHaveAttribute(
    'content',
    'A web engineer',
  );
  await expect(page.getByRole('main')).toBeFocused();
  const menu = page.getByRole('navigation', { name: 'メイン' });
  await menu.getByRole('link', { name: 'Projects' }).click();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(6);
  for (const title of [
    'Audacityの編集・書き出しツール',
    'イベント管理サービス',
    '企業ガイダンスの検索・会場案内',
    '登壇資料のSlidevテーマ',
    'DCON作品のWeb・AI連携',
  ]) {
    await page.getByRole('link', { name: title, exact: true }).click();
    await expect(
      page.getByRole('heading', { name: title, level: 1 }),
    ).toBeVisible();
    await page
      .getByRole('link', { name: 'Projects', exact: true })
      .last()
      .click();
  }
});

test('restores the project list position on back and opens new details at the top', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/projects');
  const project = page.getByRole('link', { name: 'DCON作品のWeb・AI連携' });
  await expect(project).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  const position = await page.evaluate(() => window.scrollY);
  expect(position).toBeGreaterThan(0);
  await project.click();
  await expect(page).toHaveTitle('DCON作品のWeb・AI連携 | asari');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.goBack();
  await expect(page).toHaveTitle('Projects | asari');
  await expect(project).toBeInViewport({ ratio: 1 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(position);
});

test('offers recovery when a lazy page fails to load', async ({
  page,
}, testInfo) => {
  await page.route(
    '**/assets/About-*.js',
    (route) => route.fulfill({ status: 404 }),
    { times: 1 },
  );
  await page.goto('/projects');
  const menu = page.getByRole('navigation', { name: 'メイン' });
  await menu.getByRole('link', { name: 'About' }).click();
  const retry = page.getByRole('button', { name: '再読み込み' });
  await expect(retry).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('読み込みエラー');
  await expect(page).toHaveTitle('読み込みエラー | asari');
  await menu.getByRole('link', { name: 'Projects' }).click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await menu.getByRole('link', { name: 'About' }).click();
  await expect(retry).toBeVisible();
  await recordCoverage(page, testInfo, '-before-reload');
  await retry.click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole('heading', { name: 'About' })).toBeVisible();
  await expect(page).toHaveTitle('About | asari');
});

// Keep full document loads in separate tests so afterEach records each document.
test('opens a project from a direct URL', async ({ page }) => {
  await page.goto('/projects/eventapo');
  await expect(page.getByText(/チケットのQRコード.*入退場/)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'イベント管理サービス', level: 1 }),
  ).toBeVisible();
});

test('restores navigation after an unknown project URL', async ({ page }) => {
  await page.goto('/projects/unknown');
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'ホームへ戻る' }).click();
  await expect(
    page.getByRole('heading', { name: 'asari', level: 1 }),
  ).toBeVisible();
});

test('links experience, talks and external articles on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/');
  await expectAvatarVariant(
    page.getByRole('banner').locator('.wordmark-avatar'),
    64,
  );
  await expectAvatarVariant(
    page.getByRole('img', { name: 'asariのプロフィールアイコン' }),
    96,
  );
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'asari ホーム' })).toBeFocused();
  await page.getByRole('link', { name: '自己紹介' }).click();
  await expect(page.getByRole('main')).toBeFocused();
  await expect(
    page
      .getByRole('region', { name: 'よく使う技術' })
      .getByText('TypeScript / React'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Talks & Awards' })
      .getByText('さくらインターネット賞'),
  ).toBeVisible();
  await expect(page.getByText('Kaigi on Rails 2025')).toBeVisible();
  await page.getByRole('link', { name: 'Writing', exact: true }).click();
  await expect(
    page.getByRole('link', { name: /宿題と日直を管理するWebサービスを作った/ }),
  ).toHaveAttribute('href', /https:\/\/qiita\.com\/asari194617/);
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Qiita', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: /以前に公開した記事/ }),
  ).toHaveAttribute('href', 'https://qiita.com/asari194617/items/older');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test('shows the latest title of a bundled article in Writing', async ({
  page,
}) => {
  const updated = { ...publications[2], title: '改題後の記事タイトル' };
  await page.route(apiURL, (route) =>
    route.fulfill({ json: { items: [updated] } }),
  );
  await page.goto('/writing');
  const article = page.getByRole('main').locator(`a[href="${updated.url}"]`);
  await expect(article).toHaveCount(1);
  await expect(article.locator('strong')).toHaveText(updated.title);
});

test('keeps keyboard focus until leaving the refreshed Writing list', async ({
  page,
}) => {
  const article = {
    title: '更新前の記事',
    kind: '記事',
    source: 'Qiita',
    date: '2026-12-25',
    url: 'https://qiita.com/asari194617/items/first',
  };
  await page.route(
    apiURL,
    (route) => route.fulfill({ json: { items: [article] } }),
    { times: 1 },
  );
  await page.goto('/');
  const original = page.getByRole('link', { name: /更新前の記事/ });
  await expect(original).toBeVisible();
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(apiURL, async (route) => {
    await pending;
    await route.fallback();
  });
  try {
    const refresh = page.waitForResponse(apiURL);
    await page.getByRole('link', { name: '記事・登壇一覧' }).click();
    await expect(page.getByRole('main')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(original).toBeFocused();
    release();
    await (await refresh).finished();
    await expect(original).toBeFocused();
    await expect(original).toHaveAttribute('href', article.url);
    await page.keyboard.press('Shift+Tab');
    await expect(
      page.getByRole('link', { name: 'Writing', exact: true }),
    ).toBeFocused();
    await expect(page.getByText('以前に公開した記事')).toBeVisible();
    await expect(original).toHaveCount(0);
  } finally {
    release();
  }
});

test('keeps the featured links when the publication archive is unavailable', async ({
  page,
}) => {
  await page.route(apiURL, (route) => route.fulfill({ status: 503 }));
  await page.goto('/writing');
  await expect(page.getByRole('status')).toContainText(
    '全件を取得できませんでした',
  );
  await expect(
    page.getByRole('link', { name: /宿題と日直を管理するWebサービスを作った/ }),
  ).toBeVisible();
});

test('keeps the navigation and featured links with an invalid article date', async ({
  page,
}) => {
  await page.route(apiURL, (route) =>
    route.fulfill({
      json: {
        items: [
          {
            title: 'Invalid article',
            source: 'Qiita',
            kind: '記事',
            date: '2025-02-29',
            url: 'https://qiita.com/asari194617/items/invalid-date',
          },
        ],
      },
    }),
  );
  await page.goto('/writing');
  await expect(page.getByRole('status')).toContainText(
    '全件を取得できませんでした',
  );
  const featuredArticle = page.getByRole('link', {
    name: /宿題と日直を管理するWebサービスを作った/,
  });
  await expect(featuredArticle).toBeVisible();
  await page.getByRole('link', { name: 'asari ホーム' }).click();
  await expect(featuredArticle).toBeVisible();
});

test('follows the OS color scheme and ignores an old manual preference', async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem('asari-theme', 'light'));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await expect(page.getByRole('banner').getByRole('button')).toHaveCount(0);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveCSS('color-scheme', 'light');
});

test('shows the 404 page for the removed blog', async ({ page }) => {
  await page.goto('/blog/about-this-site');
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません' }),
  ).toBeVisible();
});

test('shows the 404 page for an unknown site address', async ({ page }) => {
  await page.goto('/absent');
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません' }),
  ).toBeVisible();
});

test('retains keyboard focus while newer articles arrive on the homepage', async ({
  page,
}) => {
  let releaseResponse!: () => void;
  const responseReady = new Promise<void>((resolve) => {
    releaseResponse = resolve;
  });
  const newTitle = 'ホームに追加する新着記事';
  await page.route(apiURL, async (route) => {
    await responseReady;
    await route.fulfill({
      json: {
        items: [
          {
            title: newTitle,
            source: 'Qiita',
            kind: '記事',
            date: '2026-12-25',
            url: 'https://qiita.com/asari194617/items/new',
          },
        ],
      },
    });
  });

  try {
    await page.goto('/');
    const writing = page.getByRole('region', { name: 'Writing & Talks' });
    const links = writing.getByRole('list').getByRole('link');
    const oldest = writing.getByRole('link', {
      name: /宿題と日直を管理するWebサービスを作った/,
    });
    const originalHref =
      'https://qiita.com/asari194617/items/b033914f6fe9e429e1a5';

    await writing.getByRole('link', { name: '記事・登壇一覧' }).focus();
    for (let index = 0; index < 3; index++) {
      await page.keyboard.press('Tab');
      await expect(links.nth(index)).toBeFocused();
    }

    const reply = page.waitForResponse(apiURL);
    releaseResponse();
    await (await reply).finished();
    await expect(oldest).toBeFocused();
    await expect(oldest).toHaveAttribute('href', originalHref);
    await page.keyboard.press('Shift+Tab');
    await expect(links.nth(1)).toBeFocused();
    await expect(writing.getByText(newTitle)).toHaveCount(0);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'GitHub' })).toBeFocused();
    await expect(writing.getByText(newTitle)).toBeVisible();
    await expect(links).toHaveCount(3);
  } finally {
    releaseResponse();
  }
});

type BrowserTool = {
  name: string;
  execute(input: { query: string }): Promise<{
    markdown?: string;
    structuredContent?: { markdown: string };
  }>;
};

declare global {
  interface Window {
    registeredSearchTool?: BrowserTool;
  }
}

for (const api of ['toolManager', 'modelContext'] as const) {
  test(`registers and runs the public search tool with ${api}`, async ({
    page,
  }) => {
    await page.addInitScript((api) => {
      Object.defineProperty(api === 'toolManager' ? window : document, api, {
        value: {
          registerTool(tool: BrowserTool) {
            window.registeredSearchTool = tool;
          },
        },
      });
    }, api);
    await page.route('**/.well-known/search?q=Taskly', (route) =>
      route.fulfill({
        contentType: 'text/markdown',
        body: '# Search results\n\nTaskly',
      }),
    );
    await page.goto('/');
    await expect
      .poll(() => page.evaluate(() => window.registeredSearchTool?.name))
      .toBe('search_site');
    const markdown = await page.evaluate(async () => {
      const result = await window.registeredSearchTool?.execute({
        query: ' Taskly ',
      });
      return result?.structuredContent?.markdown ?? result?.markdown;
    });
    expect(markdown).toContain('Taskly');
  });
}
