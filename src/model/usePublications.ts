import { createContext, useContext, useEffect, useState } from 'react';
import type { Location } from 'react-router-dom';
import type { Publication } from '../content/writing';

export const publicationsURL = 'https://api.asari194617.com/v1/publications';

type Publications = {
  items: Publication[];
  status: 'loading' | 'ready' | 'error';
  hasArchive: boolean;
};

type Archive = {
  items: Publication[] | null;
  location: Location | null;
  failed: boolean;
};

export const PublicationsContext = createContext<Publications>({
  items: [],
  status: 'loading',
  hasArchive: false,
});

export function usePublications() {
  return useContext(PublicationsContext);
}

export function usePublicationRequest(location: Location | null): Publications {
  const [archive, setArchive] = useState<Archive>({
    items: null,
    location: null,
    failed: false,
  });

  useEffect(() => {
    if (!location) return;

    const controller = new AbortController();
    const markFailed = () =>
      setArchive((previous) => ({ ...previous, location, failed: true }));
    const timeout = window.setTimeout(() => {
      markFailed();
      controller.abort();
    }, 8000);

    async function load() {
      try {
        const response = await fetch(publicationsURL, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Publication request failed');
        const result = (await response.json()) as { items: Publication[] };
        if (!Array.isArray(result.items))
          throw new Error('Missing publications');
        if (!controller.signal.aborted)
          setArchive({ items: result.items, location, failed: false });
      } catch {
        if (!controller.signal.aborted) markFailed();
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void load();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [location]);

  return {
    items: archive.items ?? [],
    status:
      archive.location !== location
        ? 'loading'
        : archive.failed
          ? 'error'
          : 'ready',
    hasArchive: archive.items !== null,
  };
}
