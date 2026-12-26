import { Route, Routes } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { ProjectDetail, Projects } from './pages/Projects';
import { Writing } from './pages/Writing';

export function App() {
  return (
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
  );
}
