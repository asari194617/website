export type Project = {
  slug: string;
  title: string;
  summary: string;
  url: string;
  linkLabel: string;
  featured: boolean;
};

export const projects = [
  {
    slug: 'taskly',
    title: '課題・日直管理サービス',
    summary:
      'クラスの課題と日直をまとめて管理し、必要なタイミングで通知します。',
    url: 'https://github.com/asari194617/taskly',
    linkLabel: 'Taskly の GitHub',
    featured: true,
  },
  {
    slug: 'audacity-tools',
    title: 'Audacityの編集・書き出しツール',
    summary:
      'デスクトップアプリを開かずに、Audacityのプロジェクトを編集して書き出せます。',
    url: 'https://github.com/asari194617/audacity-tools',
    linkLabel: 'Audacity Tools の GitHub',
    featured: true,
  },
  {
    slug: 'eventapo',
    title: 'イベント管理サービス',
    summary:
      'イベントを公開し、参加申込やチケット販売、当日の入退場まで管理できます。',
    url: 'https://eventapo.com/',
    linkLabel: 'Eventapo を開く',
    featured: true,
  },
  {
    slug: 'corporate-guidance',
    title: '企業ガイダンスの検索・会場案内',
    summary: '会場で気になる企業を探し、ブースの場所をすぐに確認できます。',
    url: 'https://github.com/asari194617/taskly-nnct-corp-guidance',
    linkLabel: '企業ガイダンス支援の GitHub',
    featured: false,
  },
  {
    slug: 'slidev-theme',
    title: '登壇資料のSlidevテーマ',
    summary: '登壇資料のデザインを、Slidevで作る次の発表にも使えます。',
    url: 'https://github.com/asari194617/slide-theme',
    linkLabel: 'Slidev テーマの GitHub',
    featured: false,
  },
  {
    slug: 'yukimiru',
    title: 'DCON作品のWeb・AI連携',
    summary:
      'DCONのチームで、深層学習モデルの出力をWebで確認できるようにしました。',
    url: 'https://yukimiru.iy0306.com/',
    linkLabel: 'ユキミルを開く',
    featured: false,
  },
] as const satisfies readonly Project[];

export type ProjectSlug = (typeof projects)[number]['slug'];
