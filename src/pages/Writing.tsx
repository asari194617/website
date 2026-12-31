import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { PublicationList } from '../components/PublicationList';
import { PageIntro, PageTitle } from '../components/Sections';
import { latestPublications } from '../model/content';
import { usePublications } from '../model/usePublications';

function ArchiveAnnouncement() {
  const { status, hasArchive } = usePublications();
  const [startedWithoutArchive] = useState(!hasArchive);

  if (status === 'loading' && !hasArchive) {
    return '記事・登壇の一覧を読み込んでいます。';
  }
  if (status === 'error') {
    return hasArchive
      ? '記事・登壇の一覧を更新できませんでした。前回取得した一覧を表示しています。'
      : '記事・登壇の全件を取得できませんでした。';
  }
  if (status === 'ready' && startedWithoutArchive) {
    return (
      <span className="visually-hidden">記事・登壇の一覧を取得しました。</span>
    );
  }
  return null;
}

export function Writing() {
  const { items } = usePublications();
  const { key } = useLocation();

  return (
    <div className="container page reading">
      <PageTitle title="Writing & Talks | asari" />
      <PageIntro title="Writing & Talks" titleLang="en" />
      <p role="status">
        <ArchiveAnnouncement key={key} />
      </p>
      <PublicationList items={latestPublications(Infinity, items)} />
    </div>
  );
}
