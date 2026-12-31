import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { App } from '../../src/App';

const article = {
  title: '新着の検証用記事',
  source: 'Qiita',
  kind: '記事',
  date: '2026-12-25',
  url: 'https://qiita.com/asari194617/items/new',
};

function delayResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function renderSite(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

it.each(['/writing', '/%77riting'])(
  'loads the archive alongside the featured links at %s',
  async (path) => {
    const response = delayResponse();
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(response.promise));

    renderSite(path);
    expect(screen.getByRole('status')).toHaveTextContent(
      '記事・登壇の一覧を読み込んでいます。',
    );
    expect(
      screen.getByRole('link', {
        name: /宿題と日直を管理するWebサービスを作った/,
      }),
    ).toBeVisible();

    await act(async () => {
      response.resolve(Response.json({ items: [article] }));
    });

    expect(
      screen.getByRole('link', { name: /新着の検証用記事/ }),
    ).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(
      '記事・登壇の一覧を取得しました。',
    );
  },
);

it('keeps the focused footer link in view when the archive arrives', async () => {
  const response = delayResponse();
  vi.stubGlobal('fetch', vi.fn().mockReturnValue(response.promise));
  const user = userEvent.setup();
  renderSite('/writing');
  const github = screen.getByRole('link', { name: 'GitHub' });
  github.scrollIntoView = vi.fn();
  screen.getByRole('link', { name: /宿題と日直を管理する/ }).focus();
  await user.tab();
  expect(github).toHaveFocus();

  await act(async () => {
    response.resolve(Response.json({ items: [article] }));
  });
  expect(screen.getByText(article.title)).toBeVisible();
  expect(github).toHaveFocus();
  expect(github.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
});

it('announces a replacement initial load but stays quiet on subsequent refreshes', async () => {
  const first = delayResponse();
  const retry = delayResponse();
  const refresh = delayResponse();
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(retry.promise)
      .mockReturnValueOnce(refresh.promise),
  );
  const user = userEvent.setup();
  renderSite('/writing');
  const writing = screen.getByRole('link', { name: 'Writing' });
  const status = screen.getByRole('status');

  await user.click(writing);
  await act(async () => retry.resolve(Response.json({ items: [article] })));
  expect(status).toHaveTextContent('記事・登壇の一覧を取得しました。');
  await user.click(writing);
  await act(async () => refresh.resolve(Response.json({ items: [] })));
  expect(status).toBeEmptyDOMElement();
});

it('keeps the home archive visible during navigation and after a refresh error', async () => {
  const refresh = delayResponse();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ items: [article] }))
    .mockReturnValueOnce(refresh.promise);
  vi.stubGlobal('fetch', fetch);
  const user = userEvent.setup();

  renderSite('/');
  await screen.findByRole('link', { name: /新着の検証用記事/ });
  await user.click(screen.getByRole('link', { name: '記事・登壇一覧' }));

  expect(
    screen.getByRole('heading', { name: 'Writing & Talks' }),
  ).toBeVisible();
  expect(screen.getByRole('link', { name: /新着の検証用記事/ })).toBeVisible();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  expect(fetch).toHaveBeenCalledTimes(2);

  await act(async () => {
    refresh.resolve(new Response('', { status: 503 }));
  });

  expect(screen.getByRole('link', { name: /新着の検証用記事/ })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(
    '前回取得した一覧を表示しています。',
  );
});

it('defers a Writing refresh that removes the focused article until focus leaves the list', async () => {
  const refresh = delayResponse();
  const replacement = {
    ...article,
    title: '更新後の記事',
    url: 'https://qiita.com/asari194617/items/replacement',
  };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ items: [article] }))
      .mockReturnValueOnce(refresh.promise),
  );
  const user = userEvent.setup();

  renderSite('/');
  await screen.findByText(article.title);
  await user.click(screen.getByRole('link', { name: '記事・登壇一覧' }));
  await user.tab();
  const original = screen.getByRole('link', { name: /新着の検証用記事/ });
  expect(original).toHaveFocus();

  await act(async () => {
    refresh.resolve(Response.json({ items: [replacement] }));
  });
  expect(original).toHaveFocus();
  expect(original).toHaveAttribute('href', article.url);
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
  expect(screen.queryByText(replacement.title)).not.toBeInTheDocument();

  await user.tab({ shift: true });
  expect(screen.getByRole('link', { name: 'Writing' })).toHaveFocus();
  expect(screen.getByText(replacement.title)).toBeVisible();
  expect(original).not.toBeInTheDocument();
});

it('keeps the featured links when the first request times out', async () => {
  vi.useFakeTimers();
  try {
    const fetch = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetch);
    renderSite('/writing');
    await act(() => vi.advanceTimersByTimeAsync(8000));

    expect(screen.getByRole('status')).toHaveTextContent(
      '記事・登壇の全件を取得できませんでした。',
    );
    expect(
      screen.getByRole('link', {
        name: /宿題と日直を管理するWebサービスを作った/,
      }),
    ).toBeVisible();
  } finally {
    vi.useRealTimers();
  }
});

it('ignores a superseded response that arrives after navigation', async () => {
  const home = delayResponse();
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockReturnValueOnce(home.promise)
      .mockResolvedValueOnce(Response.json({ items: [article] })),
  );
  const user = userEvent.setup();

  renderSite('/');
  await user.click(screen.getByRole('link', { name: '記事・登壇一覧' }));
  await screen.findByRole('link', { name: /新着の検証用記事/ });

  await act(async () => {
    home.resolve(Response.json({ items: [] }));
  });

  expect(screen.getByRole('link', { name: /新着の検証用記事/ })).toBeVisible();
});
