import { useParams } from 'react-router-dom';
import { ProjectList } from '../components/ProjectList';
import { ExternalLink, PageIntro, PageTitle } from '../components/Sections';
import { projects } from '../content/projects';
import { findProject } from '../model/content';
import { NotFound } from './NotFound';

export function Projects() {
  return (
    <div className="container page">
      <PageTitle title="Projects | asari" />
      <PageIntro title="Projects" />
      <ProjectList projects={projects} heading="h2" />
    </div>
  );
}

export function ProjectDetail() {
  const { slug } = useParams();
  const project = findProject(slug);

  if (!project) return <NotFound />;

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
      {project.sections.map(({ title, paragraphs }) => (
        <section className="reading-section" key={title}>
          <h2>{title}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
