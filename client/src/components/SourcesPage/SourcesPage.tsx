/**
 * @file `SourcesPage`: the list of sources behind the facts in Jimi's replies, in APA format
 * (FR 4.8, NFR-21).
 */
import type { Source } from '@hendrix/shared';
import { useEffect, useState } from 'react';
import type { ChatApi } from '../../api';
import { formatReference } from './formatReference';
import styles from './SourcesPage.module.css';

/** Props for {@link SourcesPage}. */
export interface SourcesPageProps {
  /** Where to load the sources from. */
  api: ChatApi;
}

/**
 * The Sources page: a short introduction, then every source as a full APA reference, in the
 * alphabetical order the server sends them in, each with a hanging indent as APA lists have.
 *
 * - The list is loaded each time the page opens (`GET /api/sources`), so it is never stale; it
 *   is small, and the server keeps it ready.
 * - While it loads, the page says so; if it can't be loaded, it says that plainly with a Retry
 *   button, in the same spirit as the chat's error notice (FR 6.1).
 * - Web addresses are links that open in a new tab, so the chat stays where it was.
 */
export function SourcesPage({ api }: SourcesPageProps) {
  const [sources, setSources] = useState<Source[] | 'loading' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api.getSources().then(
      (response) => {
        if (!cancelled) setSources(response.sources);
      },
      () => {
        if (!cancelled) setSources('error');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, attempt]);

  return (
    <div className={styles.page}>
      <p className={styles.intro}>
        Jimi's replies are written by the team from these sources. This is a fan project: Jimi here
        is a chatbot, not the man himself.
      </p>
      {sources === 'loading' && <p role="status">Loading the sources…</p>}
      {sources === 'error' && (
        <div role="alert" className={styles.error}>
          <p>The sources couldn't be loaded. Check your connection and try again.</p>
          <button
            type="button"
            className={styles.retry}
            onClick={() => {
              setSources('loading');
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      {Array.isArray(sources) && (
        <ul className={styles.list} aria-label="References">
          {sources.map((source) => (
            <li key={source.id} className={styles.reference}>
              {formatReference(source.apa, styles.link)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
