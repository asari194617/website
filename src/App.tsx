import { lazy } from 'react';
import { Route, Routes, useLocation, useMatch } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import {
  PublicationsContext,
  usePublicationRequest,
} from './model/usePublications';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { Writing } from './pages/Writing';

const About = lazy(() => import('./pages/About'));
const Projects = lazy(() => import('./pages/Projects'));
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'));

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
