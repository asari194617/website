import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Project } from '../content/projects';

export function ProjectCard({
  project,
  heading: Heading = 'h3',
}: {
  project: Project;
  heading?: 'h2' | 'h3';
}) {
  return (
    <article className="project-card" data-featured={project.featured}>
      <div className="project-card-inner">
        <div className="project-card-top">
          <span className="project-category">{project.category}</span>
          <ArrowUpRight size={21} aria-hidden="true" />
        </div>
        <Heading>
          <Link className="project-title" to={`/projects/${project.slug}`}>
            {project.title}
          </Link>
        </Heading>
        <p>{project.summary}</p>
        {project.highlight && (
          <div className="project-card-highlight">
            <strong>{project.highlight.value}</strong>
            <span>{project.highlight.label}</span>
          </div>
        )}
      </div>
    </article>
  );
}
