import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import './fonts.css';
import './styles.css';

const root = document.getElementById('root')!;
const app = (
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
const prerenderedPath = root.dataset.prerenderedPath;
if (
  root.hasChildNodes() &&
  (!prerenderedPath || prerenderedPath === location.pathname)
) {
  hydrateRoot(root, app);
} else {
  // A generic Vite SPA preview can serve the home document for missing paths.
  document.head
    .querySelectorAll('[data-page-head]')
    .forEach((tag) => tag.remove());
  createRoot(root).render(app);
}
