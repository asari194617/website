import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import type { Publication } from '../../src/content/writing';

const article = {
  title: '新たに公開した記事',
  source: 'Qiita',
  kind: '記事',
  date: '2026-12-25',
  url: 'https://qiita.com/asari194617/items/recent',
} satisfies Publication;

const featured = /どんな手を使っても絶対間に合わせるスケジューラ/;

afterEach(() => vi.unstubAllGlobals());

async function renderPublications(path: string, items: unknown[]) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ items })));
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
  });
}

describe.each([
  { path: '/', heading: 'asari' },
  { path: '/writing', heading: 'Writing & Talks' },
])('publication responses on $path', ({ path, heading }) => {
  it.each([
    { issue: 'a missing date', value: { ...article, date: undefined } },
    { issue: 'a null item', value: null },
    { issue: 'an invalid date', value: { ...article, date: '2025-02-29' } },
  ])(
    'keeps the page and featured links visible with $issue',
    async ({ value }) => {
      await renderPublications(path, [article, value]);

      expect(
        screen.getByRole('heading', { name: heading, level: 1 }),
      ).toBeVisible();
      expect(screen.getByRole('navigation', { name: 'メイン' })).toBeVisible();
      expect(screen.getByRole('link', { name: featured })).toBeVisible();
      expect(
        screen.queryByRole('link', { name: /新たに公開した記事/ }),
      ).toBeNull();
      if (path === '/writing') {
        expect(screen.getByRole('status')).toHaveTextContent(
          '記事・登壇の全件を取得できませんでした。',
        );
      }
    },
  );

  it('shows a valid article and keeps the featured links', async () => {
    await renderPublications(path, [article]);

    expect(
      screen.getByRole('link', { name: /新たに公開した記事/ }),
    ).toHaveAttribute('href', article.url);
    expect(screen.getByRole('link', { name: featured })).toBeVisible();
    expect(
      screen.queryByText('記事・登壇の全件を取得できませんでした。'),
    ).toBeNull();
  });
});
