import type { Project } from './projects';
import { profile } from './site';

export type PageInfo = {
  title: string;
  description: string;
  path?: string;
};

export const pages = {
  home: { path: '/', title: profile.name, description: 'A web engineer' },
  about: {
    path: '/about',
    title: 'About',
    description:
      'asariのプロフィール、経歴、登壇・受賞、参加した技術イベント。',
  },
  projects: {
    path: '/projects',
    title: 'Projects',
    description: 'asariが開発したサービスやツールと、その設計・運用・成果。',
  },
  writing: {
    path: '/writing',
    title: 'Writing & Talks',
    description: 'asariが公開した技術記事と登壇資料。',
  },
} satisfies Record<string, PageInfo>;

export const notFoundPage = {
  title: 'ページが見つかりません',
  description: 'URLを確認するか、ホームから目的のページを探してください。',
};

export const shareImage = '/asari-avatar.jpeg';

export const projectRoute = `${pages.projects.path}/:slug`;

export function projectPath(slug: string) {
  return `${pages.projects.path}/${slug}`;
}

export function projectPage({ slug, title, summary }: Project) {
  return { path: projectPath(slug), title, description: summary };
}

export function siteURL(path: string) {
  return new URL(path, 'https://asari194617.com').href;
}
