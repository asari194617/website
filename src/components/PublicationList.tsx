import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { Publication } from '../content/writing';
import { formatDate, publicationKey } from '../model/content';

export function PublicationList({ items }: { items: Publication[] }) {
  const [itemsWhileFocused, setItemsWhileFocused] = useState<
    Publication[] | null
  >(null);

  return (
    <ul
      className="publication-list"
      onFocus={() => setItemsWhileFocused((snapshot) => snapshot ?? items)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setItemsWhileFocused(null);
        }
      }}
    >
      {(itemsWhileFocused ?? items).map((item) => {
        const { title, kind, source, date, url } = item;
        const details = (
          <>
            <span className="publication-kind">{kind}</span>
            <span className="publication-detail">
              <strong>{title}</strong>
              <span>{source}</span>
            </span>
            <time dateTime={date}>{formatDate(date)}</time>
          </>
        );

        return (
          <li key={publicationKey(item)}>
            {url ? (
              <a className="publication-row" href={url}>
                {details}
                <ArrowUpRight
                  size={17}
                  aria-hidden="true"
                  className="publication-icon"
                />
              </a>
            ) : (
              <div className="publication-row">{details}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
