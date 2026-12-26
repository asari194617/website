import { projects } from '../content/projects';
import { publications, type Publication } from '../content/writing';

export function featuredProjects() {
  return projects.filter((project) => project.featured);
}

export function findProject(slug: string | undefined) {
  return projects.find((project) => project.slug === slug);
}

export function latestPublications(
  limit: number,
  imported: Publication[] = [],
) {
  const byURL = new Map(
    [...imported, ...publications].map((item) => [
      item.url ?? item.title,
      item,
    ]),
  );
  return [...byURL.values()]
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
