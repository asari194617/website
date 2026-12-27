import { matchPath, Route, Routes, useLocation } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import { pages, projectRoute } from './content/pages';
import {
  PublicationsContext,
  usePublicationRequest,
} from './model/usePublications';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { ProjectDetail, Projects } from './pages/Projects';
import { Writing } from './pages/Writing';

export function App() {
  const location = useLocation();
  const loadsPublications =
    matchPath(pages.home.path, location.pathname) ||
    matchPath(pages.writing.path, location.pathname);
  const publications = usePublicationRequest(
    loadsPublications ? location : null,
  );

  return (
    <PublicationsContext.Provider value={publications}>
      <Routes>
        <Route element={<SiteShell />}>
          <Route index element={<Home />} />
          <Route path={pages.about.path} element={<About />} />
          <Route path={pages.projects.path} element={<Projects />} />
          <Route path={projectRoute} element={<ProjectDetail />} />
          <Route path={pages.writing.path} element={<Writing />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </PublicationsContext.Provider>
  );
}
