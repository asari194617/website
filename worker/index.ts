import { markdownPage, requestsMarkdown } from './markdown';
import { handleAgentRoute } from './agent-api';
import { agentRoutes, discoveryLinks, searchFrontMatter } from './agent-config';

interface Bindings {
  ASSETS: { fetch(request: Request): Promise<Response> };
  WEB_ANALYTICS_SITE_TOKEN: string;
}

type CloudflareRequest = Request & { cf?: { country?: string } };

async function serveAsset(request: Request, env: Bindings, url: URL) {
  const asset = await env.ASSETS.fetch(request);
  if (
    asset.status !== 404 ||
    !request.headers.get('Accept')?.includes('text/html') ||
    /^\/\.well-known(?:\/|$)/.test(url.pathname)
  ) {
    return asset;
  }

  const html = await env.ASSETS.fetch(
    new Request(new URL('/', url), { method: request.method }),
  );
  if (!html.ok) return asset;

  // Let the client render its existing NotFound route at the requested URL.
  const response = new Response(html.body, {
    status: 404,
    headers: html.headers,
  });
  response.headers.set('Cache-Control', 'no-store');
  response.headers.delete('ETag');
  return response;
}

// Match the existing Web Analytics exclusion for the EEA, UK, and Switzerland.
const excludedCountries = new Set(
  'AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK'.split(
    ' ',
  ),
);

export default {
  async fetch(request: CloudflareRequest, env: Bindings): Promise<Response> {
    const url = new URL(request.url);
    if (agentRoutes.includes(url.pathname))
      return handleAgentRoute(request, url);
    if (url.pathname !== '/_analytics/config') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return env.ASSETS.fetch(request);
      }

      const renderMarkdown = markdownPage(url.pathname);
      if (!renderMarkdown) return serveAsset(request, env, url);

      if (requestsMarkdown(request.headers.get('Accept'))) {
        return new Response(
          request.method === 'HEAD'
            ? null
            : searchFrontMatter + (await renderMarkdown()),
          {
            headers: {
              'Content-Type': 'text/markdown; charset=utf-8',
              'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff',
              Link: discoveryLinks,
              Vary: 'Accept',
            },
          },
        );
      }

      const asset = await env.ASSETS.fetch(
        new Request(new URL('/', url), request),
      );
      const response = new Response(asset.body, asset);
      const vary = response.headers
        .get('Vary')
        ?.toLowerCase()
        .split(/\s*,\s*/);
      if (!vary?.includes('accept') && !vary?.includes('*')) {
        response.headers.append('Vary', 'Accept');
      }
      response.headers.append('Link', discoveryLinks);
      return response;
    }

    const headers = { 'Cache-Control': 'private, no-store' };
    const country = request.cf?.country;
    if (
      request.method !== 'GET' ||
      url.hostname !== 'asari194617.com' ||
      !country ||
      !/^[A-Z]{2}$/.test(country) ||
      country === 'XX' ||
      excludedCountries.has(country)
    ) {
      return new Response(null, { status: 204, headers });
    }

    return Response.json({ token: env.WEB_ANALYTICS_SITE_TOKEN }, { headers });
  },
};
