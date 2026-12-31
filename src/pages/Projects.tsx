import { ProjectList } from '../components/ProjectList';
import { PageIntro, PageTitle } from '../components/Sections';
import { projects } from '../content/projects';

export default function Projects() {
  return (
    <div className="container page">
      <PageTitle title="Projects | asari" />
      <PageIntro title="Projects" titleLang="en" />
      <ProjectList projects={projects} heading="h2" />
    </div>
  );
}
