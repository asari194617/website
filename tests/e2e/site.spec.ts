import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.afterEach(async ({ page }, testInfo) => {
  if (page.isClosed()) return;
  const coverage = await page.evaluate(
    () => (window as Window & { __coverage__?: object }).__coverage__,
  );
  if (!coverage) return;
  await mkdir('coverage/e2e/parts', { recursive: true });
  await writeFile(
    `coverage/e2e/parts/${testInfo.testId}.json`,
    JSON.stringify(coverage),
  );
});

test('reads the homepage, project index and every case study', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('asari | Web Engineer');
  await expect(
    page.getByRole('region', { name: 'Projects' }).getByRole('article'),
  ).toHaveCount(3);
  await expect(
    page
      .getByRole('navigation', { name: 'ソーシャルリンク' })
      .getByRole('link'),
  ).toHaveCount(4);
  await page.getByRole('link', { name: 'Taskly', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Taskly', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(/23分47秒から2分26秒/)).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  const menu = page.getByRole('navigation', { name: 'メイン' });
  await menu.getByRole('link', { name: 'Projects' }).click();
  await expect(page.getByRole('article')).toHaveCount(6);
  for (const title of [
    'Audacity Tools',
    'Eventapo',
    '企業ガイダンス支援',
    'Slidev テーマ',
    'ユキミル',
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

test('opens a project from a direct URL and restores navigation after 404s', async ({
  page,
}) => {
  await page.goto('/projects/eventapo');
  await expect(
    page.getByRole('heading', { name: 'Eventapo', level: 1 }),
  ).toBeVisible();
  await page.evaluate(() => history.pushState({}, '', '/projects/unknown'));
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'ホームへ戻る' }).click();
  await expect(
    page.getByRole('heading', { name: 'asari', level: 1 }),
  ).toBeVisible();
});

test('links experience, talks, external articles and blog on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: '本文へスキップ' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('link', { name: '自己紹介' }).click();
  await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'さくらインターネット賞' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Writing', exact: true }).click();
  await expect(
    page.getByRole('link', { name: /宿題と日直を管理するWebサービスを作った/ }),
  ).toHaveAttribute('href', /https:\/\/qiita\.com\/asari194617/);
  await page.getByRole('link', { name: 'ブログ一覧' }).click();
  await page.getByRole('link', { name: /このサイトについて/ }).click();
  await expect(
    page.getByRole('heading', { name: 'このサイトについて', level: 1 }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test('follows the OS and keeps a manual theme across reloads', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'ダークテーマに切り替え' }).click();
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'ライトテーマに切り替え' }).click();
  await expect(root).toHaveAttribute('data-theme', 'light');
});

test('recovers from unknown blog and site addresses', async ({ page }) => {
  await page.goto('/blog/absent');
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません' }),
  ).toBeVisible();
  await page.goto('/absent');
  await expect(
    page.getByRole('heading', { name: 'ページが見つかりません' }),
  ).toBeVisible();
});
