import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PublicationList } from '../../src/components/PublicationList';
import {
  award,
  publications,
  type Publication,
} from '../../src/content/writing';
import { latestPublications } from '../../src/model/content';

const articleA = {
  title: '同じタイトル',
  source: 'Qiita',
  kind: '記事',
  date: '2026-10-11',
  url: 'https://qiita.com/asari194617/items/a',
} satisfies Publication;

const articleB = {
  ...articleA,
  date: '2026-10-12',
  url: 'https://qiita.com/asari194617/items/b',
};

const articleC = {
  ...articleA,
  title: '別のタイトル',
  date: '2026-10-13',
  url: 'https://qiita.com/asari194617/items/c',
};

function links() {
  return within(screen.getByRole('list'))
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'));
}

it('keeps same-title publications distinct through list updates', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const listing = (items: Publication[]) => (
      <PublicationList
        items={latestPublications(Infinity, [...items, award])}
      />
    );
    const fixedURLs = publications.map(({ url }) => url);
    const { rerender } = render(listing([articleA, articleB]));
    expect(links()).toEqual([articleB.url, articleA.url, ...fixedURLs]);
    expect(screen.getAllByRole('listitem')).toHaveLength(6);

    rerender(listing([articleA, articleB, articleC]));
    expect(links()).toEqual([
      articleC.url,
      articleB.url,
      articleA.url,
      ...fixedURLs,
    ]);
    expect(screen.getAllByRole('listitem')).toHaveLength(7);

    const updatedA = { ...articleA, date: '2026-10-14' };
    rerender(listing([articleA, updatedA, articleB, articleC]));
    expect(links()).toEqual([
      articleA.url,
      articleC.url,
      articleB.url,
      ...fixedURLs,
    ]);
    expect(screen.getAllByRole('listitem')).toHaveLength(7);

    rerender(listing([articleB, articleC]));
    expect(links()).toEqual([articleC.url, articleB.url, ...fixedURLs]);
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText(award.title).closest('a')).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  } finally {
    errors.mockRestore();
  }
});
