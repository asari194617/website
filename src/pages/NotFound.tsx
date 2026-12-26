import { Link } from 'react-router-dom';
import { PageIntro, PageTitle } from '../components/Sections';

export function NotFound() {
  const title = 'ページが見つかりません';
  const description =
    'URLを確認するか、ホームから目的のページを探してください。';

  return (
    <div className="container page reading">
      <PageTitle title={`${title} | asari`} description={description} />
      <PageIntro title={title} description={description} />
      <Link className="text-link" to="/">
        ホームへ戻る
      </Link>
    </div>
  );
}
