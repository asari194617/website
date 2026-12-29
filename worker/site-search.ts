import { projects } from '../src/content/projects';
import { profile } from '../src/content/site';
import { siteOrigin } from './agent-config';
import { loadPublications, markdownPage } from './markdown';

const paths = [
  '/',
  '/about',
  '/projects',
  '/writing',
  ...projects.map(({ slug }) => `/projects/${slug}`),
];

export async function sitePages() {
  let archive: ReturnType<typeof loadPublications> | undefined;
  const sharedPublications = () => (archive ??= loadPublications());
  return Promise.all(
    paths.map(async (path) => {
      const render = markdownPage(path, sharedPublications);
      if (!render) throw new Error(`No Markdown page for ${path}`);
      const markdown = await render();
      return {
        url: new URL(path, siteOrigin).href,
        title: markdown.split('\n', 1)[0].replace(/^# /, ''),
        markdown,
      };
    }),
  );
}

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
const stopWords = new Set([
  'and',
  'can',
  'how',
  'is',
  'the',
  'what',
  'when',
  'に',
  'の',
  'は',
  'を',
]);

// Index Japanese navigation and catalog labels alongside the displayed headings.
function sectionAliases(url: string, label: string) {
  if (url === `${siteOrigin}/writing`) return ['記事', '登壇', '資料'];
  if (url === `${siteOrigin}/about`) {
    if (label === profile.name) return ['プロフィール'];
    if (label === 'Experience') return ['経歴'];
  }
  return [];
}

export async function searchSite(query: string) {
  const phrase = query.normalize('NFKC').toLowerCase().trim();
  const terms = [
    ...new Set(
      [...segmenter.segment(phrase)]
        .filter(
          ({ segment, isWordLike }) => isWordLike && !stopWords.has(segment),
        )
        .map(({ segment }) => segment),
    ),
  ];
  const results = (await sitePages())
    .flatMap(({ title, markdown, url }) =>
      markdown.split(/(?=^#{1,3} )/m).flatMap((section) => {
        const [heading, ...lines] = section.trim().split('\n');
        const text = lines.join('\n').trim();
        if (!text) return [];
        const label = heading.replace(/^#{1,3} /, '');
        const aliases = sectionAliases(url, label);
        const titleText = `${title} ${label}`.normalize('NFKC').toLowerCase();
        const bodyText = text.normalize('NFKC').toLowerCase();
        const score = terms.reduce((sum, term) => {
          if (aliases.includes(term)) return sum + 4;
          if (titleText.includes(term)) return sum + 3;
          return sum + Number(bodyText.includes(term));
        }, 0);
        return score ? [{ label, text, url, score }] : [];
      }),
    )
    .sort((first, second) => second.score - first.score)
    .slice(0, 4);

  return (
    [
      '# Search results',
      ...(results.length
        ? results.map(
            ({ label, text, url }) =>
              `## ${label}\n\nSource: ${url}\n\n${text}`,
          )
        : [
            `No matching sections. Browse the [site index](${siteOrigin}/llms.txt).`,
          ]),
    ].join('\n\n') + '\n'
  );
}
