import { projects } from '../src/content/projects.ts';

export const sitePagePaths = [
  '/',
  '/about',
  '/projects',
  '/writing',
  ...projects.map(({ slug }) => `/projects/${encodeURIComponent(slug)}`),
];
