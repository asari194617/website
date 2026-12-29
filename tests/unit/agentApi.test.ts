import { readFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { mcpName, paths, siteOrigin } from '../../worker/agent-config';
import worker from '../../worker/index';

const env = {
  ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
  WEB_ANALYTICS_SITE_TOKEN: 'test',
};

function call(path: string, init?: RequestInit) {
  return worker.fetch(new Request(new URL(path, siteOrigin), init), env);
}

async function firstSearchResult(q: string) {
  const response = await call(paths.search + '?' + new URLSearchParams({ q }));
  expect(response.status).toBe(200);
  return (await response.text()).split('\n## ')[1];
}

function post(body: unknown, headers?: HeadersInit) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Content-Type', 'application/json');
  return {
    method: 'POST',
    headers: requestHeaders,
    body: JSON.stringify(body),
  };
}

async function requestSchema(path: string) {
  const spec = JSON.parse(await readFile('public/openapi.json', 'utf8'));
  const ref = spec.paths[path].post.requestBody.$ref;
  const key = ref.replace('#/components/requestBodies/', '');
  const body = spec.components.requestBodies[key];
  return z.fromJSONSchema(body.content['application/json'].schema);
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ items: [] })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('public agent interfaces', () => {
  it.each(['/.well-known', '/.well-known/'])(
    'returns an asset 404 for %s during browser navigation',
    async (path) => {
      const headers = { Accept: 'text/html' };
      const response = await call(path, { headers });
      expect(response.status).toBe(404);
      expect(await response.text()).toBe('');
      const head = await call(path, { headers, method: 'HEAD' });
      expect(head.status).toBe(404);
      expect(await head.text()).toBe('');
    },
  );

  it.each([
    '/auth.md',
    '/.well-known/nonexistent.json',
    '/api/v1/nonexistent',
    '/.well-known/openid-configuration',
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-protected-resource',
    '/agent/identity',
    '/api/v1/agent-registration',
    '/oauth2/token',
    '/oauth2/revoke',
  ])('returns 404 for the unavailable auth route %s', async (path) => {
    expect((await call(path)).status).toBe(404);
    expect((await call(path + '/', { method: 'POST' })).status).toBe(404);
  });

  it('returns published pages without credentials', async () => {
    const archive = await call(paths.pages);
    expect(archive.status).toBe(200);
    expect((await archive.json()).pages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: `${siteOrigin}/about`, title: 'About' }),
      ]),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((await call(paths.pages, { method: 'POST' })).status).toBe(405);
  });

  it('returns site sections and their links over HTTP', async () => {
    const result = await call(paths.search + '?q=Taskly');
    expect(result.status).toBe(200);
    expect(await result.text()).toMatch(
      /^# Search results[\s\S]*https:\/\/asari194617\.com\/projects\/taskly/,
    );
  });

  it.each([
    ['プロフィール', 'Web Engineer'],
    ['経歴', '長岡工業高等専門学校'],
    ['asari の経歴は', '長岡工業高等専門学校'],
    ['Experience', '長岡工業高等専門学校'],
    ['受賞歴', 'さくらインターネット賞'],
  ])('finds the About section for %s', async (q, text) => {
    const first = await firstSearchResult(q);
    expect(first).toContain(`Source: ${siteOrigin}/about`);
    expect(first).toContain(text);
  });

  it.each(['asari が公開した登壇資料を一覧で見る', '登壇資料一覧'])(
    'finds the talk archive for %s even when the home page only shows articles',
    async (q) => {
      const items = [1, 2, 3].map((id) => ({
        title: `記事${id}`,
        kind: '記事',
        source: 'Qiita',
        date: '2026-12-25',
        url: `https://qiita.com/asari194617/items/${id}`,
      }));
      vi.mocked(fetch).mockResolvedValueOnce(Response.json({ items }));
      const first = await firstSearchResult(q);
      expect(first).toContain(`Source: ${siteOrigin}/writing`);
      expect(first).toContain('https://speakerdeck.com/asari194617/');
    },
  );

  it('keeps the Slidev project first when searching by its title', async () => {
    const first = await firstSearchResult('登壇資料のSlidevテーマ');
    expect(first).toContain(`Source: ${siteOrigin}/projects/slidev-theme`);
  });

  it('keeps the empty result for unrelated queries', async () => {
    const response = await call(paths.search + '?q=nonexistentword');
    expect(await response.text()).toContain('No matching sections.');
  });

  it('requires an id and a user message for A2A searches in OpenAPI and the Worker', async () => {
    const a2a = await requestSchema(paths.a2a);
    const headers = { 'A2A-Version': '1.0' };
    const message = {
      messageId: 'test',
      role: 'ROLE_USER',
      parts: [{ text: 'Taskly' }],
    };
    const request = {
      jsonrpc: '2.0',
      method: 'SendMessage',
      params: { message },
    };
    expect(a2a.safeParse(request).success).toBe(false);
    const missingId = await call(paths.a2a, post(request, headers));
    expect(await missingId.json()).toMatchObject({ error: { code: -32600 } });

    const valid = { ...request, id: 1 };
    expect(a2a.safeParse(valid).success).toBe(true);
    for (const params of [
      {},
      { message: { ...message, role: 'ROLE_AGENT' } },
      { message: { ...message, parts: [] } },
    ]) {
      const invalid = { ...valid, params };
      expect(a2a.safeParse(invalid).success).toBe(false);
      const result = await call(paths.a2a, post(invalid, headers));
      expect(await result.json()).toMatchObject({ error: { code: -32602 } });
    }

    const response = await call(paths.a2a, post(valid, headers));
    expect(await response.json()).toMatchObject({
      id: 1,
      result: {
        message: {
          role: 'ROLE_AGENT',
          parts: [{ text: expect.stringContaining('/projects/taskly') }],
        },
      },
    });
  });

  it('allows MCP notifications without an id in OpenAPI and the Worker', async () => {
    const mcp = await requestSchema(paths.mcp);
    const notification = {
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    };
    expect(mcp.safeParse(notification).success).toBe(true);
    const accepted = await call(
      paths.mcp,
      post(notification, { Accept: 'application/json, text/event-stream' }),
    );
    expect(accepted.status).toBe(202);
  });

  it('allows a Streamable HTTP client to search the site', async () => {
    const client = new Client({ name: 'website-test', version: '1.0.0' });
    const transport = new StreamableHTTPClientTransport(
      new URL(paths.mcp, siteOrigin),
      {
        fetch: async (input, init) =>
          worker.fetch(new Request(input, init), env),
      },
    );
    try {
      await client.connect(transport);
      expect(client.getServerVersion()?.name).toBe(mcpName);
      expect((await client.listTools()).tools.map(({ name }) => name)).toEqual([
        'search_site',
      ]);
      expect(
        await client.callTool({
          name: 'search_site',
          arguments: { query: 'Taskly' },
        }),
      ).toMatchObject({
        content: [
          { type: 'text', text: expect.stringContaining('/projects/taskly') },
        ],
      });
    } finally {
      await client.close();
    }
  });
});
