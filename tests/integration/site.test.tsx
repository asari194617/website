import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { projects } from '../../src/content/projects';
import { themeKey } from '../../src/model/theme';

function renderSite(path = '/') {
  document.head.innerHTML = '<meta name="description" content="">';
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
    expect(selected.getAllByRole('article')).toHaveLength(3);
    await user.click(selected.getByRole('link', { name: 'Taskly' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Taskly' }),
    ).toBeVisible();
    expect(screen.getByRole('main')).toHaveFocus();
    expect(
      screen.getByRole('link', { name: 'Taskly の GitHub' }),
    ).toHaveAttribute('href', 'https://github.com/asari194617/taskly');
    expect(document.title).toBe('Taskly | asari');
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute(
      'content',
      projects[0].summary,
    );
  });

  it('shows all six projects and the About events and award', async () => {
    const user = userEvent.setup();
    renderSite('/projects');
    expect(screen.getAllByRole('article')).toHaveLength(6);
    await user.click(screen.getByRole('link', { name: 'About' }));
    expect(
      screen.getByRole('heading', { name: 'さくらインターネット賞' }),
    ).toBeVisible();
    expect(
      screen.getByRole('region', { name: '2026年に参加した技術イベント' }),
    ).toHaveTextContent('ABEMA Developer Conference 2026');
  });

  it('opens the blog from Writing and its post from the listing', async () => {
    const user = userEvent.setup();
    renderSite('/writing');
    expect(
      screen.getByRole('link', {
        name: /宿題と日直を管理するWebサービスを作った/,
      }),
    ).toHaveAttribute('href', expect.stringContaining('qiita.com'));
    await user.click(screen.getByRole('link', { name: 'ブログ一覧' }));
    expect(
      screen.getByRole('heading', { name: 'Blog', level: 1 }),
    ).toBeVisible();
    await user.click(screen.getByRole('link', { name: /このサイトについて/ }));
    expect(
      screen.getByRole('heading', { name: 'このサイトについて', level: 1 }),
    ).toBeVisible();
  });

  it.each(['/unknown', '/projects/unknown', '/blog/unknown'])(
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

  it('persists manual theme overrides across mounts', async () => {
    const user = userEvent.setup();
    const { unmount } = renderSite();
    await user.click(
      screen.getByRole('button', { name: 'ダークテーマに切り替え' }),
    );
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem(themeKey)).toBe('dark');
    unmount();
    renderSite('/about');
    await user.click(
      screen.getByRole('button', { name: 'ライトテーマに切り替え' }),
    );
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });
});
