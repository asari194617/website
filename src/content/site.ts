export const profile = {
  name: 'asari',
  avatar: '/asari-avatar.jpeg',
  role: 'Web Engineer',
  location: 'Tokyo, Japan',
  introduction:
    'Go・TypeScript を中心に、Webサービスの開発から運用まで取り組んでいます。',
};

export const socialLinks = [
  { label: 'GitHub', url: 'https://github.com/asari194617' },
  { label: 'X', url: 'https://x.com/asari194617' },
  { label: 'Qiita', url: 'https://qiita.com/asari194617' },
  { label: 'Speaker Deck', url: 'https://speakerdeck.com/asari194617' },
] as const;

export const experience = [
  {
    period: '2028年3月 卒業予定',
    title: '長岡工業高等専門学校',
    description: '電子制御工学科',
  },
  {
    period: '2027年',
    title: 'TSKaigi 2027',
    description: 'スポンサーチーム',
  },
  {
    period: '2026年8月',
    title: 'さくらインターネット',
    description: 'SREの業務を体験し、Go・SQLを使った性能改善に取り組みました。',
  },
  {
    period: '2024〜2025年',
    title: '高専カンファレンス',
    description: 'Webサイト、スポンサー向けシステム、デザインを担当しました。',
  },
];

export const events = [
  { date: '2025-09', title: 'Kaigi on Rails 2025' },
  { date: '2026-02-28', title: 'React Tokyo フェス 2026' },
  { date: '2026-08-19', title: 'YJC Connect Night' },
  { date: '2026-08-20', title: 'Findy 学生LT会' },
  { date: '2026-08-31', title: 'STORES Tech Conference' },
  { date: '2026-09-03', title: 'Omotesando.rb #125' },
  { date: '2026-09-26', title: 'Findy テック文化祭' },
  { date: '2026-10-03', title: 'STECH FES 2026' },
  { date: '2026-10-11', title: '技育祭' },
  { date: '2026-10-31', title: 'KomeKaigi 2026' },
  { date: '2026-11-14', title: 'PHPカンファレンス新潟2026' },
  { date: '2026-12-08', title: 'ABEMA Developer Conference 2026' },
];
