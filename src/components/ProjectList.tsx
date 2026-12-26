import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Project } from '../content/projects';

export function ProjectList({
  projects,
  heading: Heading = 'h3',
}: {
  projects: Project[];
  heading?: 'h2' | 'h3';
}) {
  return (
    <ul className="project-list">
      {projects.map(({ slug, title, summary, highlight }) => (
        <li className="project-row" key={slug}>
          <div className="project-description">
            <Heading>
              <Link className="project-title" to={`/projects/${slug}`}>
                {title}
              </Link>
            </Heading>
            <p>{summary}</p>
          </div>
          {highlight && (
            <p className="project-outcome">
              <strong>{highlight.value}</strong>
              <span>{highlight.label}</span>
            </p>
          )}
          <ArrowUpRight className="project-icon" size={18} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
