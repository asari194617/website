import { PageHead } from '../components/PageHead';
import { PublicationList } from '../components/PublicationList';
import { PageIntro } from '../components/Sections';
import { pages } from '../content/pages';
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
      <PageHead {...pages.writing} />
      <PageIntro title={pages.writing.title} />
      <p role="status">{announcement}</p>
      <PublicationList items={latestPublications(Infinity, items)} />
    </div>
  );
}
