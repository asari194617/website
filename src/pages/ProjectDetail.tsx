import { useParams } from 'react-router-dom';
import { ExternalLink, PageIntro, PageTitle } from '../components/Sections';
import { projectSections } from '../content/projectSections';
import { findProject } from '../model/content';
import { NotFound } from './NotFound';

export default function ProjectDetail() {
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
