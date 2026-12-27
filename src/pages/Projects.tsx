import { PageHead } from '../components/PageHead';
import { ProjectList } from '../components/ProjectList';
import { PageIntro } from '../components/Sections';
import { pages } from '../content/pages';
import { projects } from '../content/projects';

export default function Projects() {
  return (
    <div className="container page">
      <PageHead {...pages.projects} />
      <PageIntro title={pages.projects.title} />
      <ProjectList projects={projects} heading="h2" />
    </div>
  );
}
