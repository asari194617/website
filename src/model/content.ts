import { projects } from '../content/projects';
import { publications, type Publication } from '../content/writing';

export function featuredProjects() {
  return projects.filter((project) => project.featured);
}

export function findProject(slug: string | undefined) {
  return projects.find((project) => project.slug === slug);
}

export function publicationKey({
  url,
  kind,
  source,
  title,
  date,
}: Publication) {
  return url ? `url:${url}` : JSON.stringify([kind, source, title, date]);
}

export function latestPublications(
  limit: number,
  imported: Publication[] = [],
) {
  const byKey = new Map(imported.map((item) => [publicationKey(item), item]));
  for (const item of publications) {
    const key = publicationKey(item);
    // Articles follow the archive, but talk dates and event names are curated.
    if (item.kind === '登壇' || !byKey.has(key)) byKey.set(key, item);
  }
  // Stable sorting keeps the archive's publication-time order within a day.
  return [...byKey.values()]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, limit);
}

const fullDate = new Intl.DateTimeFormat('ja-JP', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});
const monthDate = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function formatDate(date: string) {
  const formatter = date.length === 7 ? monthDate : fullDate;
  return formatter.format(new Date(date));
}
