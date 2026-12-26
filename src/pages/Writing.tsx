import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { latestPublications } from '../model/content';

export function Writing() {
  return (
    <div className="container page reading">
      <PageTitle title="Writing & Talks | asari" />
      <PageIntro title="Writing & Talks" />
      <PublicationList items={latestPublications(Infinity)} />
    </div>
  );
}
