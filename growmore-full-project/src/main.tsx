import {createRoot, hydrateRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootElement = document.getElementById('root')!;

// The production build pre-renders the page to static HTML (see scripts/prerender.mjs),
// so search engines can read the content without running JavaScript.
// If the HTML is already there, attach to it; otherwise render from scratch (dev server).
if (rootElement.hasChildNodes()) {
  hydrateRoot(rootElement, <App />);
} else {
  createRoot(rootElement).render(<App />);
}
