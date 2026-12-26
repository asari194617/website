# asari の個人サイト

公開先は [asari194617.com](https://asari194617.com/) です。Vite・React・TypeScript で構築し、Cloudflare Workers Static Assets で配信します。

## 開発

Node.js は `.node-version` のバージョンを使います。

```sh
npm ci
npm run dev
npm run storybook
```

プロフィールと経歴は `src/content/site.ts`、開発実績は `src/content/projects.ts`、記事・登壇・ブログは `src/content/writing.ts` にあります。ブログ記事は `blogPosts` に追加すると、一覧と詳細ページが生成されます。

## 検証

```sh
npx playwright install chromium
npm run lint
npm run format:check
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:storybook
npm run test:e2e
npm run build:storybook
npm run build
```

| テスト | カバレッジの対象                                                  |
| ------ | ----------------------------------------------------------------- |
| 単体   | `src/model/` のコンテンツ検索、日付、テーマ設定                   |
| 結合   | `src/App.tsx` とページ、コンポーネント、コンテンツ、モデル        |
| E2E    | ビルドされたサイトを Chromium で操作し、`src/` の実行コードを計測 |

各スイートの行・文・関数・分岐はそれぞれ 80% 以上が必要です。CI はレポートを成果物に保存し、PR のカバレッジコメントを更新します。Storybook では Chromium で操作テストと axe のアクセシビリティチェックを実行します。

## Cloudflare Workers Builds

GitHub の `main` を本番ブランチとして Worker `asari-website` に接続します。ルートディレクトリはリポジトリのルートです。

| Cloudflare の項目 | 設定                   |
| ----------------- | ---------------------- |
| Production branch | `main`                 |
| Preview builds    | オフ                   |
| Build command     | `npm run build`        |
| Deploy command    | `npm run deploy`       |
| Build variable    | `NODE_VERSION=24.18.0` |

`cloudflare.config.ts` が独自ドメインと SPA のアセットルーティングを定義します。GitHub では `main` への変更を PR 経由に制限し、`Required CI` の成功を要求します。
