import { base64url, jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import {
  apiURL,
  assertionLifetime,
  jwtBearerGrant,
  paths,
  scope,
  siteOrigin,
  tokenAudience,
  tokenLifetime,
} from './agent-config';
import { agentJSON, methodNotAllowed, readBody, readJSON } from './agent-http';
import { sitePages } from './site-search';

export interface AgentBindings {
  AGENT_DOCS_TOKEN_KEY?: string;
}

const assertionType = 'agent-registration+jwt';
const anonymous = z.object({ type: z.literal('anonymous') });
const directRegistration = z.object({ method: z.literal('anonymous') });

function signingKey(env: AgentBindings) {
  const value = env.AGENT_DOCS_TOKEN_KEY;
  if (!value || !/^[A-Za-z0-9_-]{43}$/.test(value)) return;
  const key = base64url.decode(value);
  if (key.length === 32) return key;
}

function signToken(
  key: Uint8Array,
  type: string,
  audience: string,
  subject: string,
  expires: number,
) {
  return new SignJWT({ scope })
    .setProtectedHeader({ alg: 'HS256', typ: type })
    .setIssuer(siteOrigin)
    .setAudience(audience)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(expires)
    .setJti(crypto.randomUUID())
    .sign(key);
}

async function accessToken(key: Uint8Array, subject: string) {
  const expires = Math.floor(Date.now() / 1000) + tokenLifetime;
  const token = await signToken(key, 'JWT', siteOrigin, subject, expires);
  return agentJSON({
    access_token: token,
    token_type: 'Bearer',
    expires_in: tokenLifetime,
    scope,
  });
}

export async function registerAgent(
  request: Request,
  env: AgentBindings,
  issueAssertion: boolean,
) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const { body, error } = await readJSON(request);
  if (error) return agentJSON({ error: 'invalid_request' }, error);
  if (
    !(issueAssertion ? anonymous : directRegistration).safeParse(body).success
  ) {
    return agentJSON({ error: 'unsupported_registration_method' }, 400);
  }
  const key = signingKey(env);
  if (!key) return agentJSON({ error: 'temporarily_unavailable' }, 503);

  const id = crypto.randomUUID();
  if (!issueAssertion) return accessToken(key, id);
  const expires = Math.floor(Date.now() / 1000) + assertionLifetime;
  const assertion = await signToken(
    key,
    assertionType,
    tokenAudience,
    id,
    expires,
  );
  return agentJSON({
    registration_id: id,
    registration_type: 'anonymous',
    identity_assertion: assertion,
    assertion_expires: new Date(expires * 1000).toISOString(),
    pre_claim_scopes: [scope],
  });
}

export async function exchangeIdentity(request: Request, env: AgentBindings) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const { text, error } = await readBody(
    request,
    'application/x-www-form-urlencoded',
  );
  if (text === undefined) return agentJSON({ error: 'invalid_request' }, error);

  const params = new URLSearchParams(text);
  // The issuer has no Poppy sign-in and has never issued a refresh token.
  if (params.get('grant_type') === 'refresh_token')
    return agentJSON({ error: 'invalid_grant' }, 400);
  if (params.get('grant_type') !== jwtBearerGrant)
    return agentJSON({ error: 'unsupported_grant_type' }, 400);
  const assertions = params.getAll('assertion');
  if (
    assertions.length !== 1 ||
    !assertions[0] ||
    assertions[0].length > 2048
  ) {
    return agentJSON({ error: 'invalid_request' }, 400);
  }
  const requestedScope = params.get('scope');
  if (requestedScope !== null && requestedScope !== scope) {
    return agentJSON({ error: 'invalid_scope' }, 400);
  }
  const key = signingKey(env);
  if (!key) return agentJSON({ error: 'temporarily_unavailable' }, 503);

  try {
    const { payload } = await jwtVerify(assertions[0], key, {
      algorithms: ['HS256'],
      issuer: siteOrigin,
      audience: tokenAudience,
      typ: assertionType,
      requiredClaims: ['iat', 'exp', 'sub', 'jti'],
      maxTokenAge: assertionLifetime,
    });
    if (payload.scope === scope && payload.sub)
      return accessToken(key, payload.sub);
  } catch {
    // Invalid and expired assertions receive the same response.
  }
  return agentJSON({ error: 'invalid_grant' }, 400);
}

async function isAccessToken(token: string, key: Uint8Array) {
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['HS256'],
      issuer: siteOrigin,
      // Tokens issued before the resource identifier changed expire normally.
      audience: [siteOrigin, apiURL],
      typ: 'JWT',
      requiredClaims: ['iat', 'exp', 'sub', 'jti'],
      maxTokenAge: tokenLifetime,
    });
    return payload.scope === scope;
  } catch {
    return false;
  }
}

export async function revokeToken(request: Request, env: AgentBindings) {
  if (request.method !== 'POST') return methodNotAllowed('POST');
  const { text, error } = await readBody(
    request,
    'application/x-www-form-urlencoded',
  );
  if (text === undefined) return agentJSON({ error: 'invalid_request' }, error);
  const params = new URLSearchParams(text);
  const tokens = params.getAll('token');
  if (tokens.length !== 1 || !tokens[0])
    return agentJSON({ error: 'invalid_request' }, 400);
  const key = signingKey(env);
  if (
    params.get('token_type_hint') === 'access_token' ||
    (key && (await isAccessToken(tokens[0], key)))
  ) {
    return agentJSON({ error: 'unsupported_token_type' }, 400);
  }
  return new Response(null, { headers: { 'Cache-Control': 'no-store' } });
}

export async function readPages(request: Request, env: AgentBindings) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  const key = signingKey(env);
  if (!key) return agentJSON({ error: 'temporarily_unavailable' }, 503);

  const token = request.headers
    .get('Authorization')
    ?.match(/^Bearer ([A-Za-z0-9_.-]{1,2048})$/i)?.[1];
  if (token && (await isAccessToken(token, key)))
    return agentJSON({ pages: await sitePages() });

  return agentJSON({ error: 'unauthorized' }, 401, {
    'WWW-Authenticate': `Bearer realm="asari-website", scope="${scope}", resource_metadata="${siteOrigin}${paths.resourceMetadata}"`,
  });
}
