import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App, loadRoute } from './App';
import './fonts.css';
import './styles.css';

async function start() {
  const root = document.getElementById('root')!;
  const prerenderedPath = root.dataset.prerenderedPath;
  const canHydrate =
    root.hasChildNodes() &&
    (!prerenderedPath || prerenderedPath === location.pathname);
  const initialRoute = canHydrate
    ? await loadRoute(location.pathname)
    : undefined;
  const app = (
    <BrowserRouter>
      <App initialRoute={initialRoute} />
    </BrowserRouter>
  );
  if (canHydrate) {
    hydrateRoot(root, app);
  } else {
    createRoot(root).render(app);
  }
}

void start();
