import { describe, expect, it } from 'vitest';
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

  it('formats calendar dates in Japanese without a timezone shift', () => {
    expect(formatDate('2026-08-20')).toBe('2026/08/20');
    expect(formatDate('2026-03')).toBe('2026年3月');
  });
});
