// The browser entry (07 §4.1, §4.8). The prerendered HTML is hydrated; a page without server HTML (the
// dev server with DEV_SSR=off) is rendered from scratch. The page's code and words load before React
// starts, so the first client render matches the server's.
// tokens.css comes first: its first line declares the order of the CSS layers (07 §7.1).
// The components layer is four files, imported in cascade order (plan 9.2 S0): chrome.css, components.css,
// buy.css, footer.css. The harness imports them in the same order.
import './styles/tokens.css';
import './styles/base.css';
import './styles/chrome.css';
import './styles/components.css';
import './styles/buy.css';
import './styles/footer.css';
import './styles/utilities.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { Router, setPreloader, normalizePath } from './router/index.jsx';
import { preload } from './routes.js';
import App from './App.jsx';

setPreloader(preload);

const el = document.getElementById('root');
const app = (
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>
);

preload(normalizePath(window.location.pathname)).then(
  () => {
    if (el.firstElementChild) {
      hydrateRoot(el, app, {
        // A mismatch between the server HTML and the first client render (07 §4.8). QA reads this prefix.
        onRecoverableError: (error) => console.error('hydration', error),
      });
    } else {
      createRoot(el).render(app);
    }
  },
  (error) => console.error('The page could not load its code or words', error),
);
