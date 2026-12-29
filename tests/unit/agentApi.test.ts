import { randomBytes } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { decodeJwt, SignJWT } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  jwtBearerGrant,
  mcpName,
  paths,
  scope,
  siteOrigin,
} from '../../worker/agent-config';
import worker from '../../worker/index';

const env = {
  ASSETS: { fetch: vi.fn() },
  WEB_ANALYTICS_SITE_TOKEN: 'test',
  AGENT_DOCS_TOKEN_KEY: randomBytes(32).toString('base64url'),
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
    'returns a plain 404 for %s without falling back to the SPA',
    async (path) => {
      const response = await call(path);
      expect(response.status).toBe(404);
      expect(response.headers.get('Content-Type')).toBe(
        'text/plain; charset=utf-8',
      );
      const head = await call(path, { method: 'HEAD' });
      expect(head.status).toBe(404);
      expect(await head.text()).toBe('');
      expect(env.ASSETS.fetch).not.toHaveBeenCalled();
    },
  );

  it('exchanges an anonymous assertion for a scoped page token', async () => {
    const unauthenticated = await call(paths.pages);
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.headers.get('WWW-Authenticate')).toContain(
      paths.resourceMetadata,
    );

    const registration = await call(
      paths.identity,
      post({ type: 'anonymous' }),
    );
    expect(registration.status).toBe(200);
    const { identity_assertion } = await registration.json();
    const read = (token: string) =>
      call(paths.pages, { headers: { Authorization: `Bearer ${token}` } });
    expect((await read(identity_assertion)).status).toBe(401);

    const exchange = (assertion: string, scope = 'pages:read') =>
      call(paths.token, {
        method: 'POST',
        body: new URLSearchParams({
          grant_type: jwtBearerGrant,
          assertion,
          scope,
        }),
      });
    expect((await exchange(identity_assertion, 'pages:write')).status).toBe(
      400,
    );
    const response = await exchange(identity_assertion);
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const { access_token } = await response.json();
    expect(decodeJwt(access_token).aud).toBe(siteOrigin);
    expect((await exchange(access_token)).status).toBe(400);
    const archive = await read(access_token);
    expect(archive.status).toBe(200);
    expect((await archive.json()).pages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ url: `${siteOrigin}/about`, title: 'About' }),
      ]),
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('accepts existing API-audience tokens and rejects unrelated audiences', async () => {
    const tokenForAudience = (audience: string) =>
      new SignJWT({ scope })
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setIssuer(siteOrigin)
        .setAudience(audience)
        .setSubject('test-agent')
        .setIssuedAt()
        .setExpirationTime('1m')
        .setJti('test')
        .sign(Buffer.from(env.AGENT_DOCS_TOKEN_KEY, 'base64url'));
    const readWithAudience = async (audience: string) =>
      call(paths.pages, {
        headers: {
          Authorization: `Bearer ${await tokenForAudience(audience)}`,
        },
      });
    expect((await readWithAudience(siteOrigin + paths.api)).status).toBe(200);
    expect((await readWithAudience(siteOrigin + '/other')).status).toBe(401);
  });

  it('rejects unavailable refresh grants and supports Poppy refresh-token revocation', async () => {
    const form = (body: Record<string, string>) => ({
      method: 'POST',
      body: new URLSearchParams(body),
    });
    const refresh = await call(
      paths.token,
      form({
        grant_type: 'refresh_token',
        refresh_token: 'unknown',
      }),
    );
    expect(refresh.status).toBe(400);
    expect(await refresh.json()).toEqual({ error: 'invalid_grant' });
    expect((await call(paths.revoke, form({ token: 'unknown' }))).status).toBe(
      200,
    );
    const issued = await call(paths.register, post({ method: 'anonymous' }));
    const { access_token } = await issued.json();
    const revokeAccess = await call(
      paths.revoke,
      form({ token: access_token }),
    );
    expect(revokeAccess.status).toBe(400);
    expect(await revokeAccess.json()).toEqual({
      error: 'unsupported_token_type',
    });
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
