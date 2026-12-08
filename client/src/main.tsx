/**
 * @file Browser entry point: mounts the React app into the `#root` element of index.html.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary/ErrorBoundary';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('index.html is missing the #root element.');
}

const root = createRoot(rootElement);

if (import.meta.env.VITE_DEMO_ERRORS === 'true') {
  // The error demo (demo-errors.cmd). Loaded only then, so it never reaches normal use.
  void import('./demo/ErrorDemo').then(({ ErrorDemo }) =>
    root.render(
      <StrictMode>
        <ErrorDemo />
      </StrictMode>,
    ),
  );
} else {
  root.render(
    <StrictMode>
      {/* Outermost, so a crash anywhere in the app shows the fallback screen (NFR-17). */}
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
