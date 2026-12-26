// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  publicationsURL,
  usePublications,
} from '../../src/model/usePublications';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('publication requests', () => {
  it('loads the archive from the public API', async () => {
    const items = [{ title: 'An article' }];
    const fetch = vi.fn().mockResolvedValue(Response.json({ items }));
    vi.stubGlobal('fetch', fetch);
    const { result } = renderHook(usePublications);
    await waitFor(() =>
      expect(result.current).toEqual({ items, failed: false }),
    );
    expect(fetch).toHaveBeenCalledWith(publicationsURL, {
      signal: expect.any(AbortSignal),
    });
  });

  it.each([new Response('', { status: 503 }), Response.json({})])(
    'handles an unusable response without replacing the fallback',
    async (response) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
      const { result } = renderHook(usePublications);
      await waitFor(() =>
        expect(result.current).toEqual({ items: [], failed: true }),
      );
    },
  );

  it('times out a stalled request and aborts on navigation', async () => {
    vi.useFakeTimers();
    const fetch = vi.fn(
      (_: string, { signal }: RequestInit) =>
        new Promise((_, reject) => {
          signal?.addEventListener('abort', () => reject(signal.reason));
        }),
    );
    vi.stubGlobal('fetch', fetch);
    const { result, unmount } = renderHook(usePublications);
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(result.current.failed).toBe(true);
    expect(fetch.mock.calls[0][1].signal?.aborted).toBe(true);
    unmount();
    const next = renderHook(usePublications);
    next.unmount();
    expect(fetch.mock.calls[1][1].signal?.aborted).toBe(true);
  });
});
