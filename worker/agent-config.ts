export const siteOrigin = 'https://asari194617.com';
export const agentVersion = '1.0.0';
export const mcpName = 'com.asari194617/website';
export const wellKnownDirectoryPaths = ['/.well-known', '/.well-known/'];
export const paths = {
  catalog: '/.well-known/api-catalog',
  openapi: '/openapi.json',
  docs: '/agents.md',
  auth: '/auth.md',
  api: '/api/v1',
  pages: '/api/v1/pages',
  register: '/api/v1/agent-registration',
  identity: '/agent/identity',
  token: '/oauth2/token',
  revoke: '/oauth2/revoke',
  resourceMetadata: '/.well-known/oauth-protected-resource',
  issuerMetadata: '/.well-known/oauth-authorization-server',
  poppy: '/.well-known/poppy.json',
  search: '/.well-known/search',
  mcp: '/mcp',
  mcpCard: '/mcp/server-card',
  a2a: '/a2a',
  a2aCard: '/.well-known/agent-card.json',
  skillIndex: '/.well-known/agent-skills/index.json',
  skill: '/.well-known/agent-skills/asari-website/SKILL.md',
} as const;

export const agentRoutes: readonly string[] = [
  paths.api,
  paths.pages,
  paths.register,
  paths.identity,
  paths.token,
  paths.revoke,
  paths.search,
  paths.mcp,
  paths.a2a,
];

export const searchDiscovery = {
  instructions:
    'Search asari’s public profile, projects, articles, and talks. Results are returned in Markdown.',
  endpoint: `${siteOrigin}${paths.search}?q={query}`,
  method: 'GET',
  documentation: `${siteOrigin}${paths.docs}`,
};

export const searchFrontMatter = `---\nagent:\n${Object.entries(searchDiscovery)
  .map(([key, value]) => `  ${key}: ${JSON.stringify(value)}`)
  .join('\n')}\n---\n\n`;

export const discoveryLinks = [
  `<${paths.catalog}>; rel="api-catalog"; type="application/linkset+json"`,
  `<${paths.openapi}>; rel="service-desc"; type="application/json"`,
  `<${paths.docs}>; rel="service-doc"; type="text/markdown"`,
  `<${paths.auth}>; rel="describedby"; type="text/markdown"`,
].join(', ');

export const scope = 'pages:read';
export const tokenLifetime = 900;
export const assertionLifetime = 120;
export const maxQueryLength = 240;
export const jwtBearerGrant = 'urn:ietf:params:oauth:grant-type:jwt-bearer';
export const apiURL = new URL(paths.api, siteOrigin).href;
export const tokenAudience = new URL(paths.token, siteOrigin).href;
