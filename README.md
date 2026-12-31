# asari の個人サイト

公開先は [asari194617.com](https://asari194617.com/) です。Vite・React・TypeScript で構築し、Cloudflare Workers Static Assets で配信します。

## 開発

Node.js は `.node-version` のバージョンを使います。

```sh
npm ci
npm run dev
```

記事・登壇の取得も試す場合は、別のターミナルでローカルAPIを起動します。Goのバージョンは `api/go.mod` を参照してください。

```sh
go -C api run .
```

開発サーバーは `/v1/publications` を `127.0.0.1:18082` のAPIに転送します。APIを起動せずに画面を開く場合も、ホームと記事一覧ではリポジトリに含まれる記事・登壇を表示します。コンポーネント単体を確認するには `npm run storybook` を実行します。

プロフィールと経歴は `src/content/site.ts`、開発実績は `src/content/projects.ts`、記事・登壇・受賞は `src/content/writing.ts` にあります。

## フォント

Inter の Latin 版と Noto Sans JP のサブセットをビルドに同梱し、Workers Static Assets から配信します。Noto Sans JP はホームの共通文字と、その他の文字を Unicode の順番に分割し、ブラウザは表示する字のファイルだけを取得します。ホームの記事・登壇一覧はホーム用サブセットだけを使い、そこに含まれない字は OS の日本語フォントで表示します。

日本語の字やホームの掲載内容を変えたときは、[固定バージョンの Noto Sans JP](https://github.com/google/fonts/tree/295d98a7a0c17c68f1341eaeea354e7960ea70d3/ofl/notosansjp) をダウンロードし、`.node-version` の Node.js と Python で再生成します。生成された `src/assets/fonts/` の WOFF2 と CSS を一緒にコミットします。

```sh
python3 -m pip install 'fonttools[woff]'
python3 scripts/subset-noto-sans-jp.py 'NotoSansJP[wght].ttf'
```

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
| 単体   | `src/model/` のコンテンツ検索と日付                               |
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
| Build variable    | `NODE_VERSION=26.15.1` |

`cloudflare.config.ts` が独自ドメインと静的 404 の設定を定義します。Vite のビルドは公開ページのパスごとにエントリー HTML を出力し、公開ページでの HTML・Markdown の出し分けと API のパスを Worker に割り当てます。存在しない URL には Static Assets が `public/404.html` を HTTP 404 で返し、`/404` と `/404.html` への直接アクセスは `public/_redirects` で `/not-found` に 302 で転送します。GitHub では `main` への変更を PR 経由に制限し、`Required CI` の成功を要求します。

配信用と E2E のビルドには Preact の React 互換ランタイムを使用します。初回表示に必要な CSS は HTML に埋め込み、生成した `_headers` の CSP は埋め込んだ CSS のハッシュだけを追加で許可します。CSS が参照するフォントは引き続きハッシュ付きアセットとして配信します。

## エージェント向けインターフェース

[API カタログ](https://asari194617.com/.well-known/api-catalog)には、記事・登壇 API、サイト API、MCP、A2A を掲載します。[エージェント向け文書](https://asari194617.com/agents.md)で検索と各接続先を確認できます。

公開ページの Markdown は `GET /api/v1/pages` から JSON で取得できます。

## Web Analytics

本番ホストでは初回描画の後に `/_analytics/config` を取得し、対象地域のアクセスにだけ Cloudflare の公式タグを読み込みます。EEA・英国・スイスからのアクセスと、Cloudflare で国を判定できないアクセスにはタグの設定を返しません。自動挿入時と同じプロキシ用のタグ設定を使い、同一オリジンの `/cdn-cgi/rum` から既存の Web Analytics サイトに送信します。

本番ビルドでは公式 CDN からビーコンを取得し、内容を変えずにハッシュ付きの静的ファイルとして出力します。`/assets/` の 1 年間のキャッシュを適用し、ビーコンの内容が更新されると次回ビルドで URL も変わります。ビルド時またはブラウザーでの取得に失敗した場合は、公式 CDN の URL を直接使います。

Cloudflare の Configuration Rules で、`asari194617.com` の GET・HEAD リクエストに対し、`/cdn-cgi/` 配下を除いて `disable_rum` を有効にします。旧ビルドに戻す場合は先にこのルールを無効にすると自動挿入が再開します。 [Configuration Rules の設定](https://developers.cloudflare.com/rules/configuration-rules/settings/#disable-real-user-monitoring-rum)
