# asari auth.md

Agents can register for read-only access to a JSON collection of the public
pages on `https://asari194617.com`.

## 1. Discover registration

Read [OAuth Protected Resource Metadata](https://asari194617.com/.well-known/oauth-protected-resource)
for the resource, issuer, and scopes. Read the
[OAuth Authorization Server metadata](https://asari194617.com/.well-known/oauth-authorization-server)
for the anonymous `identity_endpoint` and `token_endpoint`.

## 2. Register an anonymous identity

```http
POST /agent/identity HTTP/1.1
Host: asari194617.com
Content-Type: application/json

{"type":"anonymous"}
```

The response contains `identity_assertion`, `assertion_expires`, and the
`pre_claim_scopes` array with `pages:read`.

## 3. Exchange the assertion

URL-encode the assertion as a form value.

```http
POST /oauth2/token HTTP/1.1
Host: asari194617.com
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=<identity_assertion>
```

The response contains `access_token`, `token_type` (`Bearer`), `expires_in`
(900 seconds), and `scope` (`pages:read`).

## 4. Read the pages

```http
GET /api/v1/pages HTTP/1.1
Host: asari194617.com
Authorization: Bearer <access_token>
```

Repeat registration after expiry. See the [agent documentation](/agents.md)
and [OpenAPI specification](/openapi.json).
