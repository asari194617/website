export type Publication = {
  title: string;
  source: string;
  kind: '登壇' | '記事' | '受賞';
  date: string;
  url?: string;
};

export const publications: Publication[] = [
  {
    title: 'どんな手を使っても絶対間に合わせるスケジューラ',
    source: '第3回さくらのAIハッカソン',
    kind: '登壇',
    date: '2026-08-29',
    url: 'https://speakerdeck.com/asari194617/donna-te-o-tsuka-temo-zettai-maniawaseru',
  },
  {
    title: 'ハッカソンで入賞した話',
    source: 'Findy 学生エンジニアLT',
    kind: '登壇',
    date: '2026-08-20',
    url: 'https://speakerdeck.com/asari194617/de-nyuushou-shita-hanashi-findy-lt',
  },
  {
    title: '宿題と日直を管理するWebサービスを作った',
    source: 'Qiita',
    kind: '記事',
    date: '2025-12-06',
    url: 'https://qiita.com/asari194617/items/b033914f6fe9e429e1a5',
  },
];

export const award: Publication = {
  date: '2026-03',
  title: 'さくらインターネット賞',
  source: '第2回さくらのAIハッカソン with Kloud',
  kind: '受賞',
};

export const talksAndAwards = [
  ...publications.filter(({ kind }) => kind === '登壇'),
  award,
];
