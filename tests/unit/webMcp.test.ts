import { afterEach, expect, it, vi } from 'vitest';
import { registerSiteSearch } from '../../src/webMcp';
import { handleAgentRoute } from '../../worker/agent-api';
import { paths, siteOrigin } from '../../worker/agent-config';

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([
  ['240 kanji', '東'.repeat(240), 200],
  ['239 kanji and an emoji', '東'.repeat(239) + '🌸', 200],
  ['121 supplementary kanji', '𠮷'.repeat(121), 200],
  ['241 kanji', '東'.repeat(241), 400],
  ['241 emoji', '🌸'.repeat(241), 400],
  ['whitespace only', '  ', 400],
] as const)(
  'WebMCP and HTTP agree on query length for %s',
  async (_, query, status) => {
    const url = new URL(paths.search, siteOrigin);
    url.searchParams.set('q', query);
    const response = await handleAgentRoute(
      new Request(url, { method: 'HEAD' }),
      url,
    );
    expect(response.status).toBe(status);

    const registerTool = vi.fn();
    vi.stubGlobal('window', {
      toolManager: { registerTool },
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('document', {});
    const fetch = vi.fn(async () => new Response('# Search results'));
    vi.stubGlobal('fetch', fetch);
    await registerSiteSearch();
    const [tool] = registerTool.mock.calls[0];
    const result = tool.execute({ query });
    if (status === 200) {
      await expect(result).resolves.toEqual({ markdown: '# Search results' });
      expect(fetch).toHaveBeenCalledWith(
        url.pathname + url.search,
        expect.anything(),
      );
    } else {
      await expect(result).rejects.toThrow('Provide a search query');
      expect(fetch).not.toHaveBeenCalled();
    }
  },
);
