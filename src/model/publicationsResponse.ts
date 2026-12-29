import type { Publication } from '../content/writing';

export const publicationsArchiveURL =
  'https://api.asari194617.com/v1/publications';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNonemptyText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isCalendarDate(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(value).toJSON()?.slice(0, 10) === value
  );
}

function isHTTPSURL(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function isPublication(value: unknown): value is Publication {
  if (!isRecord(value)) return false;
  const { title, source, kind, date, url } = value;
  return (
    isNonemptyText(title) &&
    isNonemptyText(source) &&
    (kind === '記事' || kind === '登壇') &&
    isCalendarDate(date) &&
    isHTTPSURL(url)
  );
}

export function parsePublications(value: unknown): Publication[] {
  if (
    !isRecord(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(isPublication)
  ) {
    throw new Error('Invalid publications response');
  }
  return value.items;
}
