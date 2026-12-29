import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import {
  exchangeIdentity,
  readPages,
  registerAgent,
  revokeToken,
  type AgentBindings,
} from './agent-auth';
import {
  agentVersion,
  maxQueryLength,
  mcpName,
  paths,
  siteOrigin,
} from './agent-config';
import {
  agentJSON,
  methodNotAllowed,
  readJSON,
  requestLimit,
} from './agent-http';
import { searchSite } from './site-search';

const querySchema = z.string().trim().min(1).max(maxQueryLength);
const a2aRequestSchema = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]),
  method: z.string(),
  params: z.unknown().optional(),
});
const a2aParamsSchema = z.object({
  message: z.object({
    messageId: z.string().min(1),
    contextId: z.string().min(1).optional(),
    role: z.literal('ROLE_USER'),
    parts: z.array(z.object({ text: z.string() })).min(1),
  }),
});

async function mcp(request: Request) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const origin = request.headers.get('Origin');
  if (origin !== null && origin !== siteOrigin) {
    return agentJSON({ error: 'invalid_origin' }, 403);
  }
  const server = new McpServer({ name: mcpName, version: agentVersion });
  server.registerTool(
    'search_site',
    {
      title: 'Search asari’s website',
      description:
        'Search the public profile, project write-ups, articles, and talks.',
      inputSchema: { query: querySchema },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query }) => ({
      content: [{ type: 'text', text: await searchSite(query) }],
    }),
  );
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    maxRequestBodySize: requestLimit,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}

function rpcError(
  id: number | string | null,
  code: number,
  message: string,
  status = 200,
) {
  return agentJSON({ jsonrpc: '2.0', id, error: { code, message } }, status);
}

async function a2a(request: Request) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const { body, error } = await readJSON(request);
  if (error)
    return rpcError(null, -32700, 'Expected a small JSON-RPC request', error);

  const rpc = a2aRequestSchema.safeParse(body);
  if (!rpc.success) return rpcError(null, -32600, 'Invalid request');
  const { id, method, params } = rpc.data;
  if (request.headers.get('A2A-Version') !== '1.0') {
    return rpcError(id, -32009, 'Use A2A-Version: 1.0');
  }
  if (method !== 'SendMessage') {
    if (['GetTask', 'ListTasks', 'CancelTask'].includes(method)) {
      return rpcError(id, -32004, 'This agent returns messages without tasks');
    }
    return rpcError(id, -32601, 'Method not found');
  }
  const message = a2aParamsSchema.safeParse(params);
  if (!message.success)
    return rpcError(id, -32602, 'Send a plain-text user message');
  const { parts, contextId } = message.data.message;
  const query = querySchema.safeParse(parts.map(({ text }) => text).join(' '));
  if (!query.success)
    return rpcError(
      id,
      -32602,
      `Send a query of 1 to ${maxQueryLength} characters`,
    );

  return agentJSON({
    jsonrpc: '2.0',
    id,
    result: {
      message: {
        messageId: crypto.randomUUID(),
        contextId: contextId ?? crypto.randomUUID(),
        role: 'ROLE_AGENT',
        parts: [{ text: await searchSite(query.data) }],
      },
    },
  });
}

async function search(request: Request, url: URL) {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return methodNotAllowed('GET, HEAD');
  const query = querySchema.safeParse(url.searchParams.get('q'));
  const body =
    request.method === 'HEAD'
      ? null
      : query.success
        ? await searchSite(query.data)
        : `# Search results\n\nProvide a q query of 1 to ${maxQueryLength} characters.\n`;
  return new Response(body, {
    status: query.success ? 200 : 400,
    headers: {
      'Accept-Query': 'application/x-www-form-urlencoded',
      'Cache-Control': query.success ? 'public, max-age=300' : 'no-store',
      'Content-Type': 'text/markdown; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function handleAgentRoute(
  request: Request,
  env: AgentBindings,
  url: URL,
) {
  switch (url.pathname) {
    case paths.mcp:
      return mcp(request);
    case paths.a2a:
      return a2a(request);
    case paths.search:
      return search(request, url);
    case paths.register:
      return registerAgent(request, env, false);
    case paths.identity:
      return registerAgent(request, env, true);
    case paths.token:
      return exchangeIdentity(request, env);
    case paths.revoke:
      return revokeToken(request, env);
    case paths.pages:
      return readPages(request, env);
    case paths.api:
      if (request.method === 'HEAD') {
        return new Response(null, {
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (request.method !== 'GET') return methodNotAllowed('GET, HEAD');
      return agentJSON({
        documentation: new URL(paths.docs, siteOrigin).href,
        openapi: new URL(paths.openapi, siteOrigin).href,
        registration: new URL(paths.auth, siteOrigin).href,
      });
    default:
      return agentJSON({ error: 'not_found' }, 404);
  }
}
