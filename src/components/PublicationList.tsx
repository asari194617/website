import { ArrowUpRight } from 'lucide-react';
import type { Publication } from '../content/writing';
import { formatDate } from '../model/content';

export function PublicationList({ items }: { items: Publication[] }) {
  return (
    <ul className="publication-list">
      {items.map(({ title, kind, source, date, url }) => (
        <li key={url}>
          <a className="publication-link" href={url}>
            <span className="publication-kind">{kind}</span>
            <span className="publication-detail">
              <strong>{title}</strong>
              <span>{source}</span>
            </span>
            <time dateTime={date}>{formatDate(date)}</time>
            <ArrowUpRight
              size={17}
              aria-hidden="true"
              className="publication-icon"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}
