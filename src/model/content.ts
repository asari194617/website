import { projects } from '../content/projects';
import { blogPosts, publications } from '../content/writing';

export function featuredProjects() {
  return projects.filter((project) => project.featured);
}

export function findProject(slug: string | undefined) {
  return projects.find((project) => project.slug === slug);
}

export function findPost(slug: string | undefined) {
  return blogPosts.find((post) => post.slug === slug);
}

export function latestPublications(limit: number) {
  return [...publications]
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, limit);
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat('ja-JP', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(date));
}
