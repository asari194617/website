// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Publication } from '../../src/content/writing';
import {
  publicationsURL,
  usePublicationRequest,
} from '../../src/model/usePublications';

const home = { pathname: '/', search: '', hash: '', state: null, key: 'home' };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const article = {
  title: 'An article',
  source: 'Qiita',
  kind: '記事',
  date: '2024-02-29',
  url: 'https://qiita.com/asari194617/items/article',
} satisfies Publication;

describe('publication requests', () => {
  it('loads the archive from the public API', async () => {
    const items = [
      article,
      {
        title: 'A talk',
        source: 'Speaker Deck',
        kind: '登壇',
        date: '2024-01-20',
        url: 'https://speakerdeck.com/asari194617/talk',
      },
    ];
    const fetch = vi.fn().mockResolvedValue(Response.json({ items }));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(() => usePublicationRequest(home));
    await waitFor(() =>
      expect(result.current).toEqual({
        items,
        status: 'ready',
        hasArchive: true,
      }),
    );
    expect(fetch).toHaveBeenCalledWith(publicationsURL, {
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    new Response('', { status: 503 }),
    Response.json(null),
    Response.json({}),
    Response.json({ items: [null] }),
    Response.json({ items: [{ ...article, title: ' ' }] }),
    Response.json({ items: [{ ...article, source: 42 }] }),
    Response.json({ items: [{ ...article, kind: '受賞' }] }),
    Response.json({ items: [{ ...article, date: undefined }] }),
    Response.json({ items: [{ ...article, date: 'invalid' }] }),
    Response.json({ items: [{ ...article, date: '2023-02-29' }] }),
    Response.json({ items: [{ ...article, date: '2024-13-01' }] }),
    Response.json({ items: [{ ...article, url: undefined }] }),
    Response.json({ items: [{ ...article, url: '/relative' }] }),
    Response.json({ items: [{ ...article, url: 'http://example.org/' }] }),
  ])(
    'handles an unusable response without replacing the fallback',
    async (response) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
      const { result } = renderHook(() => usePublicationRequest(home));
      await waitFor(() =>
        expect(result.current).toEqual({
          items: [],
          status: 'error',
          hasArchive: false,
        }),
      );
    },
  );

  it('skips the request when the route has no publications', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    renderHook(() => usePublicationRequest(null));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('times out a stalled request and aborts on unmount', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(
      (_: string, { signal }: RequestInit) =>
        new Promise((_, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason));
        }),
    );
    vi.stubGlobal('fetch', fetch);
    const { result, unmount } = renderHook(() => usePublicationRequest(home));
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(result.current.status).toBe('error');
    expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
    unmount();
    const next = renderHook(() => usePublicationRequest(home));
    next.unmount();
    expect(fetch.mock.calls[1][1].signal?.aborted).toBe(true);
  });
});
