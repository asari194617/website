import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mcpName, paths, siteOrigin } from '../../worker/agent-config';
import worker from '../../worker/index';

const env = {
  ASSETS: { fetch: async () => new Response(null, { status: 404 }) },
  WEB_ANALYTICS_SITE_TOKEN: 'test',
};

function call(path: string, init?: RequestInit) {
  return worker.fetch(new Request(new URL(path, siteOrigin), init), env);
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

  it('returns site sections and their links over HTTP and A2A', async () => {
    const result = await call(paths.search + '?q=Taskly');
    expect(result.status).toBe(200);
    expect(await result.text()).toMatch(
      /^# Search results[\s\S]*https:\/\/asari194617\.com\/projects\/taskly/,
    );
    const response = await call(
      paths.a2a,
      post(
        {
          jsonrpc: '2.0',
          id: 1,
          method: 'SendMessage',
          params: {
            message: {
              messageId: 'test',
              role: 'ROLE_USER',
              parts: [{ text: 'Taskly' }],
            },
          },
        },
        { 'A2A-Version': '1.0' },
      ),
    );
    expect(await response.json()).toMatchObject({
      result: {
        message: {
          role: 'ROLE_AGENT',
          parts: [{ text: expect.stringContaining('/projects/taskly') }],
        },
      },
    });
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
