interface Bindings {
  ASSETS: { fetch(request: Request): Promise<Response> };
  WEB_ANALYTICS_SITE_TOKEN: string;
}

type CloudflareRequest = Request & { cf?: { country?: string } };

// Match the existing Web Analytics exclusion for the EEA, UK, and Switzerland.
const excludedCountries = new Set(
  'AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK'.split(
    ' ',
  ),
);

export default {
  fetch(
    request: CloudflareRequest,
    env: Bindings,
  ): Response | Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname !== '/_analytics/config') {
      return env.ASSETS.fetch(request);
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
