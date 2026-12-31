import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { latestPublications } from '../model/content';
import { usePublications } from '../model/usePublications';

export function Writing() {
  const { items, status, hasArchive } = usePublications();
  let announcement = '';
  if (status === 'loading' && !hasArchive) {
    announcement = '記事・登壇の一覧を読み込んでいます。';
  }
  if (status === 'error') {
    announcement = hasArchive
      ? '記事・登壇の一覧を更新できませんでした。前回取得した一覧を表示しています。'
      : '記事・登壇の全件を取得できませんでした。';
  }
  return (
    <div className="container page reading">
      <PageTitle title="Writing & Talks | asari" />
      <PageIntro title="Writing & Talks" titleLang="en" />
      <p role="status">{announcement}</p>
      <PublicationList items={latestPublications(Infinity, items)} />
    </div>
  );
}
