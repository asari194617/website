import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';

const newArticle = {
  title: '新しく公開した記事',
  source: 'Qiita',
  kind: '記事',
  date: '2026-12-25',
  url: 'https://qiita.com/asari194617/items/new',
};

function renderHomeWithPendingPublications() {
  let respond!: (response: Response) => void;
  const promise = new Promise<Response>((resolve) => {
    respond = resolve;
  });
  vi.stubGlobal('fetch', vi.fn().mockReturnValue(promise));
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  const writing = within(
    screen.getByRole('region', { name: 'Writing & Talks' }),
  );

  return {
    writing,
    finishLoading: () =>
      act(() => respond(Response.json({ items: [newArticle] }))),
  };
}

describe('new articles on the home page', () => {
  it('preserves the focused link and its destination until focus leaves the list', async () => {
    const user = userEvent.setup();
    const { writing, finishLoading } = renderHomeWithPendingPublications();
    const articles = within(writing.getByRole('list')).getAllByRole('link');
    const oldestArticle = articles[2];
    const originalHref = oldestArticle.getAttribute('href');

    writing.getByRole('link', { name: '記事・登壇一覧' }).focus();
    for (const article of articles) {
      await user.tab();
      expect(article).toHaveFocus();
    }

    await finishLoading();
    expect(oldestArticle).toHaveFocus();
    expect(oldestArticle).toHaveAttribute('href', originalHref);
    expect(writing.queryByText(newArticle.title)).not.toBeInTheDocument();

    await user.tab({ shift: true });
    expect(articles[1]).toHaveFocus();
    expect(writing.queryByText(newArticle.title)).not.toBeInTheDocument();

    await user.tab();
    await user.tab();
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveFocus();
    expect(await writing.findByText(newArticle.title)).toBeVisible();
    expect(oldestArticle).not.toBeInTheDocument();
  });

  it('shows new articles as soon as they arrive while the list is unfocused', async () => {
    const { writing, finishLoading } = renderHomeWithPendingPublications();

    await finishLoading();
    expect(await writing.findByText(newArticle.title)).toBeVisible();
    expect(within(writing.getByRole('list')).getAllByRole('link')).toHaveLength(
      3,
    );
  });
});
