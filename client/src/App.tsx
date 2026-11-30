/**
 * @file Root component of the client. It owns the colour theme and lays out the page: the
 * header on top, the conversation in the middle and the message box at the bottom.
 */
import styles from './App.module.css';
import { Header } from './components/Header/Header';
import { useCurrentPage } from './hooks/useCurrentPage';
import { useTheme } from './hooks/useTheme';

/**
 * Top-level application component.
 *
 * The theme lives here, at the top, so every part of the app shares one setting (FR 4.6, 4.7).
 *
 * Layout (NFR-4): the page is exactly one screen tall. The header and the message box stay
 * put and only the conversation scrolls, so the message box is always visible, even with a
 * phone's on-screen keyboard open.
 */
export function App() {
  // test error
  // throw new Error('x')
  const { theme, toggleTheme } = useTheme();
  const currentPage = useCurrentPage();

  return (
    <div className={styles.app}>
      <Header theme={theme} onToggleTheme={toggleTheme} currentPage={currentPage} />
      <main className={styles.chat}>
        {currentPage === 'chat' ? (
          <>
            {/*
             * The scrolling part. `tabIndex={0}` lets keyboard users focus it and scroll with
             * the arrow keys (WCAG SC 2.1.1). Step 5 puts the message list in here.
             */}
            <section className={styles.conversation} aria-label="Conversation" tabIndex={0}>
              <p>The conversation will appear here.</p>
            </section>
            {/* Step 6 puts the message box in here. */}
            <div className={styles.composer}>
              <p>The message box will appear here.</p>
            </div>
          </>
        ) : (
          // Placeholder until step 12 builds the Sources page (FR 4.8).
          <section className={styles.conversation} aria-label="Sources" tabIndex={0}>
            <p>The list of sources will appear here.</p>
          </section>
        )}
      </main>
    </div>
  );
}
