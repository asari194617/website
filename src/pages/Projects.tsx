import { useParams } from 'react-router-dom';
import { ProjectCard } from '../components/ProjectCard';
import { ExternalLink, PageIntro, PageTitle } from '../components/Sections';
import { projects } from '../content/projects';
import { findProject } from '../model/content';
import { NotFound } from './NotFound';

export function Projects() {
  const description = 'Webサービス、開発ツール、チームでの制作。';

  return (
    <div className="container page">
      <PageTitle title="Projects | asari" description={description} />
      <PageIntro title="Projects" description={description} />
      <div className="projects-grid">
        {projects.map((project) => (
          <ProjectCard key={project.slug} project={project} heading="h2" />
        ))}
      </div>
    </div>
  );
}

export function ProjectDetail() {
  const { slug } = useParams();
  const project = findProject(slug);

  if (!project) return <NotFound />;

  return (
    <article className="container page reading">
      <PageTitle
        title={`${project.title} | asari`}
        description={project.summary}
      />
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
