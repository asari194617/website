import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { latestPublications } from '../model/content';
import { usePublications } from '../model/usePublications';

export function Writing() {
  const { items, failed } = usePublications();
  return (
    <div className="container page reading">
      <PageTitle title="Writing & Talks | asari" />
      <PageIntro title="Writing & Talks" />
      {failed && <p role="status">記事・登壇の全件を取得できませんでした。</p>}
      <PublicationList items={latestPublications(Infinity, items)} />
    </div>
  );
}
