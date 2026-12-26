import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';

function renderSite(path = '/') {
  document.head.innerHTML =
    '<meta name="description" content="A web engineer">';
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('portfolio routes', () => {
  it('links featured projects to their details and focuses the route landmark', async () => {
    const user = userEvent.setup();
    renderSite();
    const selected = within(screen.getByRole('region', { name: 'Projects' }));
    expect(selected.getAllByRole('listitem')).toHaveLength(3);
    await user.click(
      selected.getByRole('link', { name: '課題・日直管理サービス' }),
    );
    expect(
      screen.getByRole('heading', { level: 1, name: '課題・日直管理サービス' }),
    ).toBeVisible();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(
      screen.getByRole('link', { name: 'Taskly の GitHub' }),
    ).toHaveAttribute('href', 'https://github.com/asari194617/taskly');
    expect(document.title).toBe('課題・日直管理サービス | asari');
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      'A web engineer',
    );
  });

  it('shows all projects and presents the award alongside talks', async () => {
    const user = userEvent.setup();
    renderSite('/projects');
    expect(
      within(screen.getByRole('main')).getAllByRole('listitem'),
    ).toHaveLength(6);
    expect(
      screen.queryByText('Webサービス、開発ツール、チームでの制作。'),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'About' }));
    const talks = within(
      screen.getByRole('region', { name: 'Talks & Awards' }),
    );
    expect(talks.getAllByRole('listitem')).toHaveLength(3);
    expect(talks.getByText('さくらインターネット賞')).toBeVisible();
    const events = within(
      screen.getByRole('region', { name: '参加した技術イベント' }),
    );
    expect(events.getByText('Kaigi on Rails 2025')).toBeVisible();
    expect(events.getByText('ABEMA Developer Conference 2026')).toBeVisible();
    expect(screen.getByText('2024〜2025年')).toBeVisible();
    expect(screen.getByText('Web Engineer', { exact: true })).toBeVisible();
    expect(screen.queryByText('Tokyo, Japan')).not.toBeInTheDocument();
  });

  it('links articles from Writing and profiles from the footer', () => {
    renderSite('/writing');
    const page = within(screen.getByRole('main'));
    expect(
      page.getByRole('link', {
        name: /宿題と日直を管理するWebサービスを作った/,
      }),
    ).toHaveAttribute('href', expect.stringContaining('qiita.com'));
    expect(
      page.queryByRole('link', { name: /^Qiita$/ }),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('contentinfo')).getByRole('link', {
        name: 'Qiita',
      }),
    ).toBeVisible();
  });

  it.each(['/unknown', '/projects/unknown', '/blog/about-this-site'])(
    'provides a return link on %s',
    async (path) => {
      const user = userEvent.setup();
      renderSite(path);
      expect(
        screen.getByRole('heading', { name: 'ページが見つかりません' }),
      ).toBeVisible();
      await user.click(screen.getByRole('link', { name: 'ホームへ戻る' }));
      expect(
        screen.getByRole('heading', { name: 'asari', level: 1 }),
      ).toBeVisible();
    },
  );
});
