import { lazy } from 'react';
import { Route, Routes, useLocation, useMatch } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import {
  PublicationsContext,
  usePublicationRequest,
} from './model/usePublications';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { PageLoadError } from './pages/PageLoadError';
import { Writing } from './pages/Writing';

// Resolve failed imports to a page so the router remains usable.
function pageLoadFailed(error: unknown) {
  console.error('Could not load page module.', error);
  return { default: PageLoadError };
}

const About = lazy(() => import('./pages/About').catch(pageLoadFailed));
const Projects = lazy(() => import('./pages/Projects').catch(pageLoadFailed));
const ProjectDetail = lazy(() =>
  import('./pages/ProjectDetail').catch(pageLoadFailed),
);

export function App() {
  const location = useLocation();
  const home = useMatch('/');
  const writing = useMatch('/writing');
  const publications = usePublicationRequest(home || writing ? location : null);

  return (
    <PublicationsContext.Provider value={publications}>
      <Routes>
        <Route element={<SiteShell />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:slug" element={<ProjectDetail />} />
          <Route path="writing" element={<Writing />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </PublicationsContext.Provider>
  );
}
