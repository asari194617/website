import { RotateCw } from 'lucide-react';
import { PageIntro, PageTitle } from '../components/Sections';

export function PageLoadError() {
  const title = '読み込みエラー';
  return (
    <div className="container page reading">
      <PageTitle title={`${title} | asari`} />
      <div role="alert">
        <PageIntro
          title={title}
          description="通信環境を確認してから、ページを再読み込みしてください。"
        />
      </div>
      <button
        className="retry-button"
        type="button"
        onClick={() => window.location.reload()}
      >
        <RotateCw size={16} aria-hidden="true" />
        再読み込み
      </button>
    </div>
  );
}
