/**
 * @file Root component of the client. It owns the colour theme and lays out the page: the
 * header on top, the conversation in the middle and the message box at the bottom.
 */
import { useMemo, useState } from 'react';
import { api as defaultApi, type ChatApi } from './api';
import styles from './App.module.css';
import { ChatInput } from './components/ChatInput/ChatInput';
import { Header } from './components/Header/Header';
import { MessageList } from './components/MessageList/MessageList';
import { SpotifyConsentContext } from './components/SpotifyPlayer/spotifyConsent';
import { useConversation } from './hooks/useConversation';
import { useCurrentPage } from './hooks/useCurrentPage';
import { useStickToBottom } from './hooks/useStickToBottom';
import { usePreventPageDrag } from './hooks/usePreventPageDrag';
import { useVisibleViewport } from './hooks/useVisibleViewport';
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
 * phone's on-screen keyboard open. The conversation stays at its newest message unless the
 * user scrolls up (FR 4.4), and keeps its place across a visit to another page, as does any
 * half-written message (FR 1.7).
 */
export function App({ api = defaultApi, typingDelay }: AppProps) {
  const { theme, toggleTheme } = useTheme();
  // Keeps the app inside the visible screen when the phone keyboard opens, and stops the
  // page itself being dragged around (NFR-4).
  useVisibleViewport();
  usePreventPageDrag();
  const currentPage = useCurrentPage();
  const conversation = useConversation(api, { typingDelay });
  // Lives here, not in the chat view, so the scroll position survives a visit to Sources.
  const { scrollRef, scrollToBottom } = useStickToBottom();
  // The unsent message, kept here so it survives a visit to any other page (FR 1.7). In
  // React state only, so a refresh still starts afresh and nothing is stored (FR 4.5, NFR-23).
  const [draft, setDraft] = useState('');
  // Whether the user has agreed to Spotify's cookies (FR 8.7). Here at the top so one answer
  // covers every song player and lasts across a visit to Sources; React state only, so a
  // refresh asks again and nothing is stored in the browser (NFR-23).
  const [spotifyAllowed, setSpotifyAllowed] = useState(false);
  const spotifyConsent = useMemo(
    () => ({ allowed: spotifyAllowed, allow: () => setSpotifyAllowed(true) }),
    [spotifyAllowed],
  );

  /**
   * Sends the user's message and jumps back to the newest message, even if they had
   * scrolled up, so they see their message and Jimi's reply.
   * @param text The message, already trimmed by the message box.
   */
  const handleSend = (text: string) => {
    scrollToBottom();
    conversation.send(text);
  };

  return (
    <div className={styles.app}>
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        currentPage={currentPage}
        online={conversation.status === 'ready'}
      />
      <main className={styles.chat}>
        {currentPage === 'chat' ? (
          <>
            {/*
             * The scrolling part. `tabIndex={0}` lets keyboard users focus it and scroll with
             * the arrow keys (WCAG SC 2.1.1).
             */}
            <section
              ref={scrollRef}
              className={styles.conversation}
              aria-label="Conversation"
              tabIndex={0}
            >
              <SpotifyConsentContext value={spotifyConsent}>
                <MessageList messages={conversation.messages} isTyping={conversation.isTyping} />
              </SpotifyConsentContext>
            </section>
            <div className={styles.composer}>
              <ChatInput
                onSend={handleSend}
                canSend={conversation.status === 'ready' && !conversation.isTyping}
                draft={draft}
                onDraftChange={setDraft}
              />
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
