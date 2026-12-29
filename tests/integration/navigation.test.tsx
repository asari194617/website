import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { App } from '../../src/App';

it.each([
  ['/projects', 'Projects', 'Projects'],
  ['/%70rojects', 'Projects', 'Projects'],
  ['/projects/?view=all#main', 'Projects', 'Projects'],
  ['/projects/taskly', '課題・日直管理サービス', null],
  ['/projects/unknown', 'ページが見つかりません', null],
  ['/about', 'About', 'About'],
  ['/%61bout', 'About', 'About'],
  ['/writing', 'Writing & Talks', 'Writing'],
  ['/%77riting', 'Writing & Talks', 'Writing'],
])(
  'marks the current page in the main navigation for %s',
  async (path, heading, current) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ items: [] })),
    );
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: heading }),
    ).toBeVisible();
    const navigation = within(
      screen.getByRole('navigation', { name: 'メイン' }),
    );
    const currentLinks = navigation.queryAllByRole('link', { current: 'page' });
    expect(currentLinks).toHaveLength(current ? 1 : 0);
    if (current) expect(currentLinks[0]).toHaveAccessibleName(current);
  },
);
