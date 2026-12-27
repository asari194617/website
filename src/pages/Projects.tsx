import { useParams } from 'react-router-dom';
import { PageHead } from '../components/PageHead';
import { ProjectList } from '../components/ProjectList';
import { ExternalLink, PageIntro } from '../components/Sections';
import { pages, projectPage } from '../content/pages';
import { projects } from '../content/projects';
import { findProject } from '../model/content';
import { NotFound } from './NotFound';

export function Projects() {
  return (
    <div className="container page">
      <PageHead {...pages.projects} />
      <PageIntro title={pages.projects.title} />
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
      <PageHead {...projectPage(project)} />
      <PageIntro
        title={project.title}
        description={project.summary}
        back={{ to: pages.projects.path, label: pages.projects.title }}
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
