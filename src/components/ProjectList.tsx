import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { projectPath } from '../content/pages';
import type { Project } from '../content/projects';

export function ProjectList({
  projects,
  heading: Heading = 'h3',
}: {
  projects: readonly Project[];
  heading?: 'h2' | 'h3';
}) {
  return (
    <ul className="project-list">
      {projects.map(({ slug, title, summary }) => (
        <li className="project-row" key={slug}>
          <div className="project-description">
            <Heading>
              <Link className="project-title" to={projectPath(slug)}>
                {title}
              </Link>
            </Heading>
            <p>{summary}</p>
          </div>
          <ArrowUpRight className="project-icon" size={18} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
