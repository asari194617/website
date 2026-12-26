export type Project = {
  slug: string;
  title: string;
  summary: string;
  url: string;
  linkLabel: string;
  featured: boolean;
  sections: { title: string; paragraphs: string[] }[];
};

export const projects: Project[] = [
  {
    slug: 'taskly',
    title: '課題・日直管理サービス',
    summary:
      'クラスの課題と日直をまとめて管理し、必要なタイミングで通知します。',
    url: 'https://github.com/asari194617/taskly',
    linkLabel: 'Taskly の GitHub',
    featured: true,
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
    title: 'Audacityの編集・書き出しツール',
    summary:
      'デスクトップアプリを開かずに、Audacityのプロジェクトを編集して書き出せます。',
    url: 'https://github.com/asari194617/audacity-tools',
    linkLabel: 'Audacity Tools の GitHub',
    featured: true,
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
    title: 'イベント管理サービス',
    summary:
      'イベントを公開し、参加申込やチケット販売、当日の入退場まで管理できます。',
    url: 'https://eventapo.com/',
    linkLabel: 'Eventapo を開く',
    featured: true,
    sections: [
      {
        title: '利用者の課題',
        paragraphs: [
          '主催者は、イベントの告知やチケット販売に加え、当日の受付や入退場も管理します。Eventapoでは、イベントの公開から当日の会場運営まで一つのサービスで行えます。',
        ],
      },
      {
        title: '設計と運用',
        paragraphs: [
          '申込項目をイベントに合わせて設定できるカスタムフォームと、申込後の処理を外部につなぐWebhookを実装しました。',
          '会場ではチケットのQRコードをスキャンして入退場を記録できます。改札モードでは、参加者の入場状況に応じて入場と退場を自動で切り替えます。参加者への一斉連絡にも対応しています。',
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
    title: '企業ガイダンスの検索・会場案内',
    summary: '会場で気になる企業を探し、ブースの場所をすぐに確認できます。',
    url: 'https://github.com/asari194617/taskly-nnct-corp-guidance',
    linkLabel: '企業ガイダンス支援の GitHub',
    featured: false,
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
    title: '登壇資料のSlidevテーマ',
    summary: '登壇資料のデザインを、Slidevで作る次の発表にも使えます。',
    url: 'https://github.com/asari194617/slide-theme',
    linkLabel: 'Slidev テーマの GitHub',
    featured: false,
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
    title: 'DCON作品のWeb・AI連携',
    summary:
      'DCONのチームで、深層学習モデルの出力をWebで確認できるようにしました。',
    url: 'https://yukimiru.iy0306.com/',
    linkLabel: 'ユキミルを開く',
    featured: false,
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
