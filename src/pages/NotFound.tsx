import { Link } from 'react-router-dom';
import { PageHead } from '../components/PageHead';
import { PageIntro } from '../components/Sections';
import { notFoundPage } from '../content/pages';

export function NotFound() {
  return (
    <div className="container page reading">
      <PageHead {...notFoundPage} />
      <PageIntro {...notFoundPage} />
      <Link className="text-link" to="/">
        ホームへ戻る
      </Link>
    </div>
  );
}
