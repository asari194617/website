import { describe, expect, it } from 'vitest';
import {
  featuredProjects,
  findPost,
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

  it('looks up project and blog slugs and handles unknown routes', () => {
    expect(findProject('corporate-guidance')?.title).toBe('企業ガイダンス支援');
    expect(findProject('absent')).toBeUndefined();
    expect(findPost('about-this-site')?.title).toBe('このサイトについて');
    expect(findPost(undefined)).toBeUndefined();
  });

  it('lists publications newest first and limits the results', () => {
    expect(latestPublications(2).map(({ date }) => date)).toEqual([
      '2026-08-29',
      '2026-08-20',
    ]);
    expect(latestPublications(Infinity).at(-1)?.source).toBe('Qiita');
    expect(latestPublications(0)).toEqual([]);
  });

  it('formats calendar dates in Japanese without a timezone shift', () => {
    expect(formatDate('2026-08-20')).toBe('2026/08/20');
  });
});
