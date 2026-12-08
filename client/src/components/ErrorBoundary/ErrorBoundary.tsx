/**
 * @file `ErrorBoundary`: catches any crash while React draws the app and shows a fallback
 * screen instead of a blank page (NFR-17).
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import styles from './ErrorBoundary.module.css';

/** Props for {@link ErrorBoundary}. */
export interface ErrorBoundaryProps {
  /** The part of the app this boundary protects. */
  children: ReactNode;
  /** What the Reload button does. Defaults to reloading the page; tests pass a spy. */
  onReload?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Shows an in-character "something went wrong" screen with a Reload button if anything inside
 * it throws while rendering.
 *
 * It has to be a class: React only offers error boundaries through the class methods
 * `getDerivedStateFromError` and `componentDidCatch`; there is no hook for it.
 *
 * Errors in event handlers and network calls are not caught here. Those are handled where they
 * happen, with the in-character error notice and Retry button (FR 6.1, see ErrorNotice).
 *
 * Reloading starts a fresh conversation, which is expected because nothing is saved (FR 4.5).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  /**
   * Switches to the fallback screen on the next render.
   */
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  /**
   * Logs the error to the browser console for developers. The details are never shown on
   * screen, so users don't see stack traces (NFR-12, NFR-17).
   * @param error The error that was thrown.
   * @param info Which component threw it.
   */
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The app crashed and the error boundary caught it:', error, info.componentStack);
  }

  /**
   * Draws the children, or the fallback screen after a crash.
   */
  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const reload = this.props.onReload ?? (() => window.location.reload());
    return (
      <main className={styles.page}>
        <div className={styles.panel} role="alert">
          <h1 className={styles.title}>Whoa, I blew a string.</h1>
          <p>Something went wrong on our side. Reloading the page usually fixes it.</p>
          <button type="button" className={styles.button} onClick={reload}>
            Reload the page
          </button>
        </div>
      </main>
    );
  }
}
