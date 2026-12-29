import { projects, type Project } from '../src/content/projects';
import { projectSections } from '../src/content/projectSections';
import {
  events,
  experience,
  profile,
  socialLinks,
  technologies,
} from '../src/content/site';
import { talksAndAwards, type Publication } from '../src/content/writing';
import {
  featuredProjects,
  findProject,
  formatDate,
  latestPublications,
} from '../src/model/content';
import {
  parsePublications,
  publicationsArchiveURL,
} from '../src/model/publicationsResponse';
import { siteOrigin } from './agent-config';

export function requestsMarkdown(accept: string | null) {
  return (
    accept?.split(',').some((entry) => {
      const [type, ...parameters] = entry.toLowerCase().split(';');
      if (type.trim() !== 'text/markdown') return false;

      const quality = parameters.find((parameter) =>
        /^\s*q\s*=/.test(parameter),
      );
      if (quality === undefined) return true;

      const weight = Number(quality.split('=')[1]);
      return weight > 0 && weight <= 1;
    }) ?? false
  );
}

function inlineText(value: string) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\\`*_[\]<>]/g, '\\$&');
}

function link(label: string, url: string) {
  const href = new URL(url, siteOrigin).href
    .replaceAll('(', '%28')
    .replaceAll(')', '%29');
  return `[${inlineText(label)}](${href})`;
}

function projectList(items: readonly Project[]) {
  return items
    .map(
      ({ slug, title, summary }) =>
        `- ${link(title, `/projects/${slug}`)} — ${inlineText(summary)}`,
    )
    .join('\n');
}

function publicationList(items: Publication[]) {
  return items
    .map(
      ({ title, kind, source, date, url }) =>
        `- ${url ? link(title, url) : inlineText(title)} — ${kind}・${inlineText(source)}・${formatDate(date)}`,
    )
    .join('\n');
}

export async function loadPublications() {
  try {
    const response = await fetch(publicationsArchiveURL, {
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) return parsePublications(await response.json());
    await response.body?.cancel();
  } catch {
    // The published site can still show its bundled articles and talks.
  }
  return [];
}

function document(...blocks: string[]) {
  return `${blocks.join('\n\n')}\n`;
}

function home(items: Publication[]) {
  return document(
    `# ${profile.name}`,
    `${profile.role} · ${profile.location}`,
    link('自己紹介', '/about'),
    '## Projects',
    projectList(featuredProjects()),
    link('すべてのプロジェクト', '/projects'),
    '## Writing & Talks',
    publicationList(latestPublications(3, items)),
    link('記事・登壇一覧', '/writing'),
  );
}

function about() {
  return document(
    '# About',
    `## ${profile.name}`,
    profile.role,
    profile.bio,
    '## よく使う技術',
    technologies
      .map(({ name, description }) => `- **${name}** — ${description}`)
      .join('\n'),
    '## Experience',
    experience
      .map(
        ({ period, title, description }) =>
          `- **${inlineText(title)}**（${period}） — ${description}`,
      )
      .join('\n'),
    '## Talks & Awards',
    publicationList(talksAndAwards),
    '## 参加した技術イベント',
    events
      .map(({ date, title }) => `- ${formatDate(date)} — ${inlineText(title)}`)
      .join('\n'),
    '## Links',
    socialLinks.map(({ label, url }) => `- ${link(label, url)}`).join('\n'),
  );
}

function writing(items: Publication[]) {
  return document(
    '# Writing & Talks',
    publicationList(latestPublications(Infinity, items)),
  );
}

export function markdownPage(
  pathname: string,
  loadArchive = loadPublications,
): (() => string | Promise<string>) | undefined {
  let path: string;
  try {
    path = decodeURI(pathname).replace(/\/+$/, '') || '/';
  } catch {
    return;
  }
  switch (path.toLowerCase()) {
    case '/':
      return async () => home(await loadArchive());
    case '/about':
      return about;
    case '/projects':
      return () => document('# Projects', projectList(projects));
    case '/writing':
      return async () => writing(await loadArchive());
  }

  const project = findProject(path.match(/^\/projects\/([^/]+)$/i)?.[1]);
  if (project) {
    return () =>
      document(
        `# ${inlineText(project.title)}`,
        project.summary,
        link(project.linkLabel, project.url),
        ...projectSections[project.slug].flatMap(({ title, paragraphs }) => [
          `## ${inlineText(title)}`,
          ...paragraphs,
        ]),
        link('Projects', '/projects'),
      );
  }
}
