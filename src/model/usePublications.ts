import { useEffect, useState } from 'react';
import type { Publication } from '../content/writing';

export const publicationsURL = import.meta.env.DEV
  ? '/v1/publications'
  : 'https://api.asari194617.com/v1/publications';

export function usePublications() {
  const [items, setItems] = useState<Publication[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setFailed(true);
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
        setItems(result.items);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        window.clearTimeout(timeout);
      }
    }

    void load();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return { items, failed };
}
