# asari サイトのエージェント向けインターフェース

- [API カタログ](/.well-known/api-catalog)と [OpenAPI](/openapi.json) で公開インターフェースを確認できます。
- [記事・登壇 API](https://api.asari194617.com/v1/publications) は Qiita の記事と Speaker Deck の登壇資料を JSON で返します。`updatedAt` は最後に取得できた一覧の更新時刻です。
- [サイト検索](/.well-known/search?q=Taskly)では、プロフィール、開発実績、記事・登壇を検索できます。結果にはページへのリンクと関連する本文が含まれます。
- `GET /api/v1/pages` はページ全体を JSON で返します。[Auth.md](/auth.md) の手順で発行した `pages:read` トークンを `Authorization: Bearer` ヘッダーに付けてください。

## MCP

Streamable HTTP に対応するクライアントから
`https://asari194617.com/mcp` へ接続し、`search_site` に `query` を渡します。
接続先は [MCP Server Card](/mcp/server-card) でも確認できます。

## A2A

[Agent Card](/.well-known/agent-card.json) の JSON-RPC エンドポイントに
`A2A-Version: 1.0` を付けて `SendMessage` を呼び出します。
`ROLE_USER` のテキストを検索し、結果を `ROLE_AGENT` のメッセージで返します。

## ブラウザーからの利用

WebMCP 対応ブラウザーでは、サイト上の読み取り専用ツール `search_site` で検索できます。
[Poppy マニフェスト](/.well-known/poppy.json)は公開ページの閲覧を案内します。
DNS-AID の `_index._agents.asari194617.com` は [AI カタログ](/.well-known/ai-catalog.json) の発見に使えます。
