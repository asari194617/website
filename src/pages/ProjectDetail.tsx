import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ExternalLink, PageIntro, PageTitle } from '../components/Sections';
import { projectSections } from '../content/projectSections';
import { projects } from '../content/projects';
import { findProject } from '../model/content';
import { NotFound } from './NotFound';

export default function ProjectDetail() {
  const { slug } = useParams();
  const project = findProject(slug);

  if (!project) return <NotFound />;

  const index = projects.indexOf(project);
  const previous = projects[index - 1];
  const next = projects[index + 1];

  return (
    <article className="container page reading">
      <PageTitle title={`${project.title} | asari`} />
      <PageIntro
        title={project.title}
        description={project.summary}
        back={{ to: '/projects', label: 'Projects' }}
      >
        <ExternalLink href={project.url}>{project.linkLabel}</ExternalLink>
      </PageIntro>
      {projectSections[project.slug].map(({ title, paragraphs }) => (
        <section className="reading-section" key={title}>
          <h2>{title}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
      <nav className="project-navigation" aria-label="前後の作品">
        {previous && (
          <Link
            className="text-link"
            rel="prev"
            to={`/projects/${previous.slug}`}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>
              前の作品 <br />
              {previous.title}
            </span>
          </Link>
        )}
        {next && (
          <Link className="text-link" rel="next" to={`/projects/${next.slug}`}>
            <span>
              次の作品 <br />
              {next.title}
            </span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </nav>
    </article>
  );
}
