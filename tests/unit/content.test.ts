import { describe, expect, it } from 'vitest';
import { publications, type Publication } from '../../src/content/writing';
import {
  featuredProjects,
  findProject,
  formatDate,
  latestPublications,
} from '../../src/model/content';

describe('portfolio content', () => {
  it('features the three primary projects in their display order', () => {
    expect(featuredProjects().map(({ slug }) => slug)).toEqual([
      'taskly',
      'audacity-tools',
      'eventapo',
    ]);
  });

  it('looks up project slugs and handles unknown routes', () => {
    expect(findProject('corporate-guidance')?.title).toBe(
      '企業ガイダンスの検索・会場案内',
    );
    expect(findProject('absent')).toBeUndefined();
    expect(findProject(undefined)).toBeUndefined();
  });

  it('lists publications newest first and limits the results', () => {
    expect(latestPublications(2).map(({ date }) => date)).toEqual([
      '2026-08-29',
      '2026-08-20',
    ]);
    expect(latestPublications(Infinity).at(-1)?.source).toBe('Qiita');
    expect(latestPublications(0)).toEqual([]);
  });

  it('keeps the archive order within a day when limiting the home list', () => {
    const articles: Publication[] = ['18', '15', '12', '09'].map((hour) => ({
      title: `News${hour}`,
      source: 'Qiita',
      kind: '記事',
      date: '2026-12-28',
      url: `https://qiita.com/asari194617/items/${hour}`,
    }));
    expect(latestPublications(3, articles)).toEqual(articles.slice(0, 3));
  });

  it('uses the current article title and preserves curated talk details', () => {
    const talk = publications[0];
    const renamed = { ...publications[2], title: '改題後の記事タイトル' };
    const uploaded = { ...talk, source: 'Speaker Deck', date: '2026-09-01' };
    expect(latestPublications(Infinity, [renamed, uploaded])).toEqual([
      talk,
      publications[1],
      renamed,
    ]);
  });

  it('formats calendar dates in Japanese without a timezone shift', () => {
    expect(formatDate('2026-08-20')).toBe('2026/08/20');
    expect(formatDate('2026-03')).toBe('2026年3月');
  });
});
