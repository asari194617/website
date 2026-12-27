import { useParams } from 'react-router-dom';
import { PageHead } from '../components/PageHead';
import { ExternalLink, PageIntro } from '../components/Sections';
import { pages, projectPage } from '../content/pages';
import { projectSections } from '../content/projectSections';
import { findProject } from '../model/content';
import { NotFound } from './NotFound';

export default function ProjectDetail() {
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
      {projectSections[project.slug].map(({ title, paragraphs }) => (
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
