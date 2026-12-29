import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Plugin } from 'vite';
import { publicationsArchiveURL } from '../src/model/publicationsResponse.ts';
import {
  agentVersion,
  apiURL,
  jwtBearerGrant,
  mcpName,
  paths,
  scope,
  searchDiscovery,
  siteOrigin,
  tokenAudience,
} from '../worker/agent-config.ts';

const href = (path: string) => new URL(path, siteOrigin).href;
const publicationsHealth = new URL('/healthz', publicationsArchiveURL).href;
const skillDescription =
  'Find public information about asari’s projects, articles, and talks with the site and its publications API.';

function catalogEntry(anchor: string, title: string, status?: string) {
  return {
    anchor,
    'service-desc': [
      { href: href(paths.openapi), type: 'application/json', title },
    ],
    'service-doc': [{ href: href(paths.docs), type: 'text/markdown' }],
    ...(status ? { status: [{ href: status }] } : {}),
  };
}

const assets = {
  [paths.catalog]: {
    linkset: [
      catalogEntry(
        publicationsArchiveURL,
        'Publications API',
        publicationsHealth,
      ),
      catalogEntry(apiURL, 'Website API'),
      catalogEntry(href(paths.mcp), 'Website MCP'),
      catalogEntry(href(paths.a2a), 'Website A2A'),
    ],
  },
  [paths.resourceMetadata]: {
    resource: siteOrigin,
    resource_name: 'asari website API',
    authorization_servers: [siteOrigin],
    scopes_supported: [scope],
    bearer_methods_supported: ['header'],
    resource_documentation: href(paths.docs),
  },
  [paths.issuerMetadata]: {
    issuer: siteOrigin,
    token_endpoint: tokenAudience,
    revocation_endpoint: href(paths.revoke),
    protected_resources: [siteOrigin],
    grant_types_supported: [jwtBearerGrant, 'refresh_token'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [scope],
    agent_auth: {
      skill: href(paths.auth),
      identity_endpoint: href(paths.identity),
      register_uri: href(paths.register),
      identity_types_supported: ['anonymous'],
      anonymous: { credential_types_supported: ['access_token'] },
    },
  },
  [paths.poppy]: {
    protocol_version: '1.0',
    organization: { name: 'asari', domain: new URL(siteOrigin).hostname },
    auth: { disabled: true },
    web: {},
  },
  [paths.mcpCard]: {
    $schema:
      'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: mcpName,
    version: agentVersion,
    title: 'asari website',
    description:
      'Search asari’s public profile, projects, articles, and talks.',
    remotes: [{ type: 'streamable-http', url: href(paths.mcp) }],
  },
  [paths.a2aCard]: {
    name: 'asari website search',
    description:
      'Find published profile, project, article, and talk information on asari194617.com.',
    version: agentVersion,
    supportedInterfaces: [
      {
        url: href(paths.a2a),
        protocolBinding: 'JSONRPC',
        protocolVersion: '1.0',
      },
    ],
    documentationUrl: href(paths.docs),
    capabilities: { streaming: false, pushNotifications: false },
    defaultInputModes: ['text/plain'],
    defaultOutputModes: ['text/plain'],
    skills: [
      {
        id: 'search-site',
        name: 'Search asari’s website',
        description: 'Return relevant site sections with source links.',
        tags: ['portfolio', 'publications', 'search'],
        examples: ['Audacity Tools', 'Qiita の記事を探す'],
      },
    ],
  },
};

export function agentDiscovery(): Plugin {
  return {
    name: 'agent-discovery',
    applyToEnvironment: (environment) => environment.name === 'client',
    transformIndexHtml() {
      return Object.entries(searchDiscovery).map(([name, content]) => ({
        tag: 'meta',
        attrs: { name: `agent:${name}`, content },
        injectTo: 'head' as const,
      }));
    },
    async generateBundle() {
      const skill = await readFile(
        new URL(`../public${paths.skill}`, import.meta.url),
      );
      const documents = {
        ...assets,
        [paths.skillIndex]: {
          $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
          skills: [
            {
              name: 'asari-website',
              type: 'skill-md',
              description: skillDescription,
              url: href(paths.skill),
              digest: `sha256:${createHash('sha256').update(skill).digest('hex')}`,
            },
          ],
        },
      };
      for (const [path, document] of Object.entries(documents)) {
        this.emitFile({
          type: 'asset',
          fileName: path.slice(1),
          source: `${JSON.stringify(document, null, 2)}\n`,
        });
      }
    },
  };
}
