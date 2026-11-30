/**
 * @file Root component of the client. It owns the colour theme and lays out the page: the
 * header on top, the conversation in the middle and the message box at the bottom.
 */
import { api as defaultApi, type ChatApi } from './api';
import styles from './App.module.css';
import { Header } from './components/Header/Header';
import { MessageList } from './components/MessageList/MessageList';
import { useConversation } from './hooks/useConversation';
import { useCurrentPage } from './hooks/useCurrentPage';
import { useTheme } from './hooks/useTheme';

/** Props for {@link App}. */
export interface AppProps {
  /** Where to load data from. Defaults to the app's API (real server or mock); tests pass their own. */
  api?: ChatApi;
  /**
   * How long "Jimi is typing…" shows before a reply, in ms. Defaults to a random 1–3 s
   * (FR 4.3); tests pass `() => 0`.
   */
  typingDelay?: () => number;
}

/**
 * Top-level application component.
 *
 * The theme and the conversation live here, at the top, so every part of the app shares
 * them (FR 4.6, 4.7). Because the conversation is held here rather than in the chat view, it
 * is still there after a visit to the Sources page.
 *
 * Layout (NFR-4): the page is exactly one screen tall. The header and the message box stay
 * put and only the conversation scrolls, so the message box is always visible, even with a
 * phone's on-screen keyboard open.
 */
export function App({ api = defaultApi, typingDelay }: AppProps) {
  const { theme, toggleTheme } = useTheme();
  const currentPage = useCurrentPage();
  const conversation = useConversation(api, { typingDelay });

  return (
    <div className={styles.app}>
      <Header theme={theme} onToggleTheme={toggleTheme} currentPage={currentPage} />
      <main className={styles.chat}>
        {currentPage === 'chat' ? (
          <>
            {/*
             * The scrolling part. `tabIndex={0}` lets keyboard users focus it and scroll with
             * the arrow keys (WCAG SC 2.1.1).
             */}
            <section className={styles.conversation} aria-label="Conversation" tabIndex={0}>
              <MessageList messages={conversation.messages} isTyping={conversation.isTyping} />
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
