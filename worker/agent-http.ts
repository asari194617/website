export const requestLimit = 8192;

export function agentJSON(body: unknown, status = 200, headers?: HeadersInit) {
  const output = new Headers(headers);
  output.set('Cache-Control', 'no-store');
  output.set('X-Content-Type-Options', 'nosniff');
  return Response.json(body, { status, headers: output });
}

export function methodNotAllowed(allow: string) {
  return agentJSON({ error: 'method_not_allowed' }, 405, { Allow: allow });
}

export async function readBody(
  request: Request,
  mediaType: string,
): Promise<{ text: string; error?: never } | { error: number; text?: never }> {
  const type = request.headers
    .get('Content-Type')
    ?.split(';')[0]
    .trim()
    .toLowerCase();
  if (type !== mediaType) return { error: 415 };
  if (!request.body) return { error: 400 };

  const reader = request.body.getReader();
  const buffer = new Uint8Array(requestLimit);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > buffer.length) {
        await reader.cancel();
        return { error: 413 };
      }
      buffer.set(value, offset);
      offset += value.length;
    }
    return {
      text: new TextDecoder('utf-8', { fatal: true }).decode(
        buffer.subarray(0, offset),
      ),
    };
  } catch {
    return { error: 400 };
  } finally {
    reader.releaseLock();
  }
}

export async function readJSON(
  request: Request,
): Promise<{ body: unknown; error?: never } | { error: number; body?: never }> {
  const { text, error } = await readBody(request, 'application/json');
  if (text === undefined) return { error };
  try {
    const body: unknown = JSON.parse(text);
    return { body };
  } catch {
    return { error: 400 };
  }
}
