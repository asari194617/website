import { maxQueryLength, paths } from '../worker/agent-config';

const name = 'search_site';
const title = 'Search asari’s website';
const description =
  'Find relevant public profile, project, article, and talk information with source links.';
const inputSchema = {
  type: 'object',
  required: ['query'],
  properties: {
    query: { type: 'string', minLength: 1, maxLength: maxQueryLength },
  },
};
const outputSchema = {
  type: 'object',
  required: ['markdown'],
  properties: { markdown: { type: 'string' } },
};

type RegistrationOptions = { signal: AbortSignal };
type SearchInput = { query?: unknown };
type SearchResult = { markdown: string };
type Registration = void | Promise<unknown>;
type ToolManager = {
  registerTool(
    tool: {
      name: string;
      naturalLanguageProperties: {
        title: string;
        description: string;
        inputSchema: typeof inputSchema;
        outputSchema: typeof outputSchema;
        annotations: { effectHint: 'none'; outputTrustHint: 'untrusted' };
      };
      execute(
        input: SearchInput,
        options?: RegistrationOptions,
      ): Promise<SearchResult>;
    },
    options: RegistrationOptions,
  ): Registration;
};
type ModelContext = {
  registerTool(
    tool: {
      name: string;
      title: string;
      description: string;
      inputSchema: typeof inputSchema;
      outputSchema: typeof outputSchema;
      annotations: { readOnlyHint: true };
      execute(input: SearchInput): Promise<{
        content: { type: 'text'; text: string }[];
        structuredContent: SearchResult;
      }>;
    },
    options: RegistrationOptions,
  ): Registration;
};

export async function registerSiteSearch() {
  const manager = (window as Window & { toolManager?: ToolManager })
    .toolManager;
  const modelContext = (document as Document & { modelContext?: ModelContext })
    .modelContext;
  if (!manager?.registerTool && !modelContext?.registerTool) return;

  const lifetime = new AbortController();
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) lifetime.abort();
  });
  const options = { signal: lifetime.signal };
  const execute = async (input: SearchInput, context?: RegistrationOptions) => {
    const query = typeof input?.query === 'string' ? input.query.trim() : '';
    if (!query || [...query].length > maxQueryLength) {
      throw new Error(
        `Provide a search query of 1 to ${maxQueryLength} characters.`,
      );
    }

    const response = await fetch(
      `${paths.search}?${new URLSearchParams({ q: query })}`,
      {
        headers: { Accept: 'text/markdown' },
        credentials: 'omit',
        signal: context?.signal ?? lifetime.signal,
      },
    );
    if (!response.ok)
      throw new Error(`Site search returned HTTP ${response.status}.`);
    return { markdown: await response.text() };
  };

  try {
    if (manager?.registerTool) {
      await manager.registerTool(
        {
          name,
          execute,
          naturalLanguageProperties: {
            title,
            description,
            inputSchema,
            outputSchema,
            annotations: { effectHint: 'none', outputTrustHint: 'untrusted' },
          },
        },
        options,
      );
    } else if (modelContext?.registerTool) {
      await modelContext.registerTool(
        {
          name,
          title,
          description,
          inputSchema,
          outputSchema,
          annotations: { readOnlyHint: true },
          async execute(input) {
            const result = await execute(input);
            return {
              content: [{ type: 'text', text: result.markdown }],
              structuredContent: result,
            };
          },
        },
        options,
      );
    }
  } catch (error) {
    if (!lifetime.signal.aborted)
      console.warn('Could not register the site search tool.', error);
  }
}
