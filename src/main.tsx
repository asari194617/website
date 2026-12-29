import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { loadAnalyticsAfterPaint } from './webAnalytics';
import { registerSiteSearch } from './webMcp';
import './fonts.css';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);

loadAnalyticsAfterPaint();
void registerSiteSearch();
