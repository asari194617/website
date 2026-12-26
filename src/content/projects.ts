export type Project = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  url: string;
  linkLabel: string;
  featured: boolean;
  tone: 'violet' | 'green' | 'peach' | 'plain';
  highlight?: { value: string; label: string };
  sections: { title: string; paragraphs: string[] }[];
};

export const projects: Project[] = [
  {
    slug: 'taskly',
    title: 'Taskly',
    category: '課題・日直管理',
    summary: 'クラスの課題と日直をまとめ、必要なタイミングで通知するサービス。',
    url: 'https://github.com/asari194617/taskly',
    linkLabel: 'Taskly の GitHub',
    featured: true,
    tone: 'violet',
    highlight: { value: '2分26秒', label: '改善後の CI/CD 実行時間' },
    sections: [
      {
        title: '利用者の課題',
        paragraphs: [
          '提出期限や日直の当番を覚えておく負担を減らすため、課題と当番を一か所に集め、期限や順番に合わせて知らせる仕組みを作りました。実際にクラスで利用し、継続運用しました。',
        ],
      },
      {
        title: '設計と運用',
        paragraphs: [
          '共有DBを採用し、課題・当番・通知が同じデータを参照できる構成にしました。連携はシンプルになりますが、スキーマ変更の影響が複数の機能に及ぶため、変更の互換性や障害時の影響範囲を考慮する必要があります。',
          '通知の配信をバッチで処理し、監視を組み合わせて運用しました。認証連携に加え、AIエージェントからも使えるよう、課題や当番を扱うMCPを開発しました。',
          'AI駆動開発では、仕様に期待する動作を書き出し、差分レビューとテストで確かめ、CI/CDで同じ確認を繰り返せるようにしました。',
        ],
      },
      {
        title: '成果',
        paragraphs: [
          'CI/CDの実行時間を23分47秒から2分26秒に短縮しました。',
          '日直忘れは月約3回から平均1回に減りました。クラスで運用していた当時の観測値です。',
        ],
      },
    ],
  },
  {
    slug: 'audacity-tools',
    title: 'Audacity Tools',
    category: '音声編集の自動化',
    summary:
      'Audacityのプロジェクトを、デスクトップアプリを開かず編集・書き出し。',
    url: 'https://github.com/asari194617/audacity-tools',
    linkLabel: 'Audacity Tools の GitHub',
    featured: true,
    tone: 'green',
    highlight: { value: 'CLI + MCP', label: 'macOS向けヘッドレス処理' },
    sections: [
      {
        title: '利用者の課題',
        paragraphs: [
          '録音済みのAudacityプロジェクトを繰り返し編集・書き出しする作業を、スクリプトやAIエージェントから実行できるようにしました。',
        ],
      },
      {
        title: '設計と運用',
        paragraphs: [
          '保存済みプロジェクトの処理を別プロセスに分け、CLIとMCPから使える構成にしました。MCPのファイル書き出しは明示的に許可して使います。',
        ],
      },
      {
        title: '成果',
        paragraphs: [
          'macOSでAudacityの画面を開かずに、クリップ編集やプロジェクトの書き出しを実行できます。',
        ],
      },
    ],
  },
  {
    slug: 'eventapo',
    title: 'Eventapo',
    category: 'イベント運営',
    summary: 'イベントごとの申込フローを組み立てられる管理サービス。',
    url: 'https://eventapo.com/',
    linkLabel: 'Eventapo を開く',
    featured: true,
    tone: 'peach',
    highlight: { value: '企業へ譲渡', label: '開発から運用移管まで' },
    sections: [
      {
        title: '利用者の課題',
        paragraphs: [
          'イベントごとに必要な申込項目が異なり、集めた情報を主催者の既存の運用にもつなぐ必要がありました。',
        ],
      },
      {
        title: '設計と運用',
        paragraphs: [
          '申込項目をイベントに合わせて設定できるカスタムフォームと、申込後の処理を外部につなぐWebhookを実装しました。',
          '企業への移管にあたり、S3のデータ移行を行いました。',
        ],
      },
      {
        title: '成果',
        paragraphs: ['イベント管理サービスを開発し、企業へ売却しました。'],
      },
    ],
  },
  {
    slug: 'corporate-guidance',
    title: '企業ガイダンス支援',
    category: '企業探索・会場案内',
    summary: '気になる企業とブースの場所を、当日すぐに確認できるツール。',
    url: 'https://github.com/asari194617/taskly-nnct-corp-guidance',
    linkLabel: '企業ガイダンス支援の GitHub',
    featured: false,
    tone: 'plain',
    sections: [
      {
        title: '開発内容',
        paragraphs: [
          '企業探索と会場マップをひとつにまとめました。会場で通信が不安定でも確認できるオフライン参照と、Tasklyとの連携に対応しています。',
        ],
      },
    ],
  },
  {
    slug: 'slidev-theme',
    title: 'Slidev テーマ',
    category: 'OSS・登壇資料',
    summary: '登壇資料のデザインを次のスライドでも使えるようにしたテーマ。',
    url: 'https://github.com/asari194617/slide-theme',
    linkLabel: 'Slidev テーマの GitHub',
    featured: false,
    tone: 'plain',
    sections: [
      {
        title: '開発内容',
        paragraphs: [
          '自分のスライドデザインを、複数の発表で再利用できるSlidevテーマとしてOSS化しました。',
        ],
      },
    ],
  },
  {
    slug: 'yukimiru',
    title: 'ユキミル',
    category: 'DCON・チーム開発',
    summary: 'DCONのチームで、Web・API・深層学習モデルの連携を担当。',
    url: 'https://yukimiru.iy0306.com/',
    linkLabel: 'ユキミルを開く',
    featured: false,
    tone: 'plain',
    sections: [
      {
        title: '担当したこと',
        paragraphs: [
          'DCONに向けたチーム開発でWebとAPIを担当し、深層学習の出力をWeb側で扱えるように連携を実装しました。',
        ],
      },
    ],
  },
];
