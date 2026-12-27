import { lazy, type ComponentType } from 'react';
import { matchPath, Route, Routes, useLocation } from 'react-router-dom';
import { SiteShell } from './components/SiteShell';
import { pages, projectRoute } from './content/pages';
import {
  PublicationsContext,
  usePublicationRequest,
} from './model/usePublications';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { Writing } from './pages/Writing';

const routeLoaders = [
  { path: pages.about.path, load: () => import('./pages/About') },
  { path: pages.projects.path, load: () => import('./pages/Projects') },
  { path: projectRoute, load: () => import('./pages/ProjectDetail') },
];

const lazyRoutes = routeLoaders.map(({ path, load }) => ({
  path,
  Component: lazy(load),
}));

type LoadedRoute = { path: string; Component: ComponentType };

export async function loadRoute(
  pathname: string,
): Promise<LoadedRoute | undefined> {
  const route = routeLoaders.find(({ path }) => matchPath(path, pathname));
  if (route) {
    return { path: route.path, Component: (await route.load()).default };
  }
}

export function App({ initialRoute }: { initialRoute?: LoadedRoute }) {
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
          {lazyRoutes.map(({ path, Component }) => {
            const Page =
              initialRoute?.path === path ? initialRoute.Component : Component;
            return <Route key={path} path={path} element={<Page />} />;
          })}
          <Route path={pages.writing.path} element={<Writing />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </PublicationsContext.Provider>
  );
}
