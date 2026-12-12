/**
 * @file Root component of the client. It owns the colour theme and lays out the page: the
 * header on top, the conversation in the middle and the message box at the bottom.
 */
import { MESSAGE_MAX_LENGTH } from '@hendrix/shared';
import { useCallback, useMemo, useRef, useState } from 'react';
import { api as defaultApi, type ChatApi } from './api';
import styles from './App.module.css';
import { ChatInput, type ChatInputHandle } from './components/ChatInput/ChatInput';
import { Header } from './components/Header/Header';
import { MessageList } from './components/MessageList/MessageList';
import { GiphyConsentContext } from './components/GiphyGif/giphyConsent';
import { SpotifyConsentContext } from './components/SpotifyPlayer/spotifyConsent';
import { useConversation } from './hooks/useConversation';
import { SourcesPage } from './components/SourcesPage/SourcesPage';
import { TourPoster } from './components/TourPoster/TourPoster';
import { goToPage, useCurrentPage } from './hooks/useCurrentPage';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useStickToBottom } from './hooks/useStickToBottom';
import { useSuggestions } from './hooks/useSuggestions';
import { usePreventPageDrag } from './hooks/usePreventPageDrag';
import { useVisibleViewport } from './hooks/useVisibleViewport';
import { useTheme } from './hooks/useTheme';

/** From this width the tour poster fits beside the chat; narrower screens have it as a page. */
const POSTER_BESIDE_QUERY = '(min-width: 64rem)';

/**
 * Which version of Jimi's tour poster message suits the screen right now (FR 7.2). Read when
 * the message is due, so it matches the layout the user sees then.
 */
function tourIntroLayout(): 'wide' | 'narrow' {
  const beside =
    typeof window.matchMedia === 'function' && window.matchMedia(POSTER_BESIDE_QUERY).matches;
  return beside ? 'wide' : 'narrow';
}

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
 *
 * Errors (FR 6.1): when a request fails or takes longer than 5 seconds, Jimi says so in
 * character, with a Retry button, where his reply would have gone, and his status dot shows
 * him offline (FR 4.10). If his greeting failed, Retry loads it again. If a message got no
 * reply, its bubble is taken away and its text put back in the message box (unless the user
 * has already typed something new there). Send stays disabled until Retry works, and Retry
 * sends whatever is in the box, so the user can fix the message first; Enter in the box
 * does the same.
 *
 * Tour poster (FR 7.2, FR 7.3): on wide screens a gig poster beside the chat lists the four
 * topics, lit once explored; on narrow ones it is a page in the menu. Picking a topic puts one
 * of its suggested questions in the message box. Right after his greeting, Jimi says where
 * to find the poster, in words that fit the layout.
 *
 * Suggestions (FR 1.5, FR 1.6): the empty message box takes turns showing suggested
 * questions, in a random order, leaving out any Jimi has already answered (see ChatInput).
 */
export function App({ api = defaultApi, typingDelay }: AppProps) {
  const { theme, toggleTheme } = useTheme();
  // Keeps the app inside the visible screen when the phone keyboard opens, and stops the
  // page itself being dragged around (NFR-4).
  useVisibleViewport();
  usePreventPageDrag();
  // From 64rem the tour poster fits beside the chat; narrower screens have it as a page
  // (FR 7.2). Widening the window while on that page brings the chat back, poster beside it.
  const posterBeside = useMediaQuery(POSTER_BESIDE_QUERY);
  const hashPage = useCurrentPage();
  const currentPage = hashPage === 'tour' && posterBeside ? 'chat' : hashPage;
  // The unsent message, kept here so it survives a visit to any other page (FR 1.7). In
  // React state only, so a refresh still starts afresh and nothing is stored (FR 4.5, NFR-23).
  const [draft, setDraft] = useState('');
  // A message that got no reply goes back in the box for a retry (FR 6.1), unless the user
  // has started a new one while waiting, which is then the one Retry sends.
  const restoreDraft = useCallback(
    (text: string) => setDraft((current) => (current.trim() === '' ? text : current)),
    [],
  );
  const conversation = useConversation(api, {
    typingDelay,
    onReplyFailed: restoreDraft,
    tourIntroLayout,
  });
  // Intents Jimi has answered so far, so their suggestions stop showing (FR 1.5).
  const answeredIntentIds = useMemo(
    () => new Set(conversation.messages.flatMap((m) => (m.intentId ? [m.intentId] : []))),
    [conversation.messages],
  );
  // Loaded once here, so a visit to Sources doesn't load them again.
  const suggestions = useSuggestions(api, answeredIntentIds);
  // The tour poster (FR 7.2): the topics that count, the ones Jimi has talked about, and the
  // ones with a suggested question left to offer.
  const tourAreas = useMemo(
    () => conversation.areas.filter((area) => area.tracked),
    [conversation.areas],
  );
  const exploredAreaIds = useMemo(
    () => new Set(conversation.messages.flatMap((m) => (m.areaId ? [m.areaId] : []))),
    [conversation.messages],
  );
  const areasWithQuestions = useMemo(
    () => new Set(suggestions.map((suggestion) => suggestion.areaId)),
    [suggestions],
  );
  const chatInput = useRef<ChatInputHandle>(null);
  // Lives here, not in the chat view, so the scroll position survives a visit to Sources.
  const { scrollRef, scrollToBottom } = useStickToBottom();
  // The conversation panel, so Retry can hand the focus to it (see handleRetry).
  const conversationPanel = useRef<HTMLElement | null>(null);
  const conversationRef = useCallback(
    (element: HTMLElement | null) => {
      conversationPanel.current = element;
      const stopSticking = scrollRef(element);
      return () => {
        conversationPanel.current = null;
        stopSticking?.();
      };
    },
    [scrollRef],
  );
  // Whether the user has agreed to Spotify's cookies (FR 8.7). Here at the top so one answer
  // covers every song player and lasts across a visit to Sources; React state only, so a
  // refresh asks again and nothing is stored in the browser (NFR-23).
  const [spotifyAllowed, setSpotifyAllowed] = useState(false);
  const spotifyConsent = useMemo(
    () => ({ allowed: spotifyAllowed, allow: () => setSpotifyAllowed(true) }),
    [spotifyAllowed],
  );
  // The same for GIPHY's cookies (FR 8.4): asked separately, because it is a different company.
  const [giphyAllowed, setGiphyAllowed] = useState(false);
  const giphyConsent = useMemo(
    () => ({ allowed: giphyAllowed, allow: () => setGiphyAllowed(true) }),
    [giphyAllowed],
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

  /**
   * A topic picked on the tour poster (FR 7.2): its next suggested question goes in the message
   * box, to change or send, as with a suggestion's "+". From the poster's own page, the chat
   * comes back with it. With a mouse or keyboard the box gets the focus, ready to send; not with
   * a finger, because on a phone that opens the keyboard.
   * @param areaId The topic area picked.
   * @param byTouch True when it was tapped with a finger.
   */
  const handlePickTopic = (areaId: string, byTouch: boolean) => {
    const question = suggestions.find((suggestion) => suggestion.areaId === areaId);
    if (!question) return;
    setDraft(question.text);
    if (currentPage !== 'chat') goToPage('#/');
    else if (!byTouch) chatInput.current?.focus();
  };

  const poster = (className: string) => (
    <TourPoster
      className={className}
      areas={tourAreas}
      explored={exploredAreaIds}
      withQuestions={areasWithQuestions}
      onPick={handlePickTopic}
    />
  );

  // Retry sends what is in the box, so it can't be used while that is empty or too long.
  const trimmedDraft = draft.trim();
  const draftSendable = trimmedDraft.length > 0 && trimmedDraft.length <= MESSAGE_MAX_LENGTH;

  /**
   * The error notice's Retry button (FR 6.1): loads the greeting again, or sends the message
   * box's text and clears the box, as Send would. The button then disappears, so the focus
   * moves to the conversation panel next to where it was, rather than being lost.
   */
  const handleRetry = () => {
    if (conversation.status === 'error') {
      conversation.retryGreeting();
    } else {
      if (!draftSendable) return;
      handleSend(trimmedDraft);
      setDraft('');
    }
    conversationPanel.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <div className={styles.app}>
        <Header
          theme={theme}
          onToggleTheme={toggleTheme}
          currentPage={currentPage}
          online={conversation.status === 'ready' && !conversation.replyFailed}
        />
        <main
          className={
            currentPage === 'tour' ? `${styles.chat} ${styles.posterPageMain}` : styles.chat
          }
        >
          {currentPage === 'chat' ? (
            <>
              {/*
               * The scrolling part. `tabIndex={0}` lets keyboard users focus it and scroll with
               * the arrow keys (WCAG SC 2.1.1).
               */}
              <section
                ref={conversationRef}
                className={styles.conversation}
                aria-label="Conversation"
                tabIndex={0}
              >
                <SpotifyConsentContext value={spotifyConsent}>
                  <GiphyConsentContext value={giphyConsent}>
                    <MessageList
                      messages={conversation.messages}
                      isTyping={conversation.isTyping}
                      error={
                        conversation.status === 'error'
                          ? 'greeting'
                          : conversation.replyFailed
                            ? 'reply'
                            : null
                      }
                      onRetry={handleRetry}
                      retryDisabled={conversation.replyFailed && !draftSendable}
                    />
                  </GiphyConsentContext>
                </SpotifyConsentContext>
              </section>
              <div className={styles.composer}>
                <ChatInput
                  ref={chatInput}
                  suggestions={suggestions}
                  onSend={handleSend}
                  canSend={conversation.status === 'ready' && !conversation.isTyping}
                  sendButtonBlocked={conversation.replyFailed}
                  draft={draft}
                  onDraftChange={setDraft}
                />
              </div>
            </>
          ) : currentPage === 'tour' ? (
            // A box of its own, made with the page, sizes the poster (App.module.css).
            <div className={styles.posterPageBox}>{poster(styles.posterPage)}</div>
          ) : (
            // The sources of Jimi's facts (FR 4.8, NFR-21). The panel scrolls like the chat.
            <section className={styles.conversation} aria-label="Sources" tabIndex={0}>
              <SourcesPage api={api} />
            </section>
          )}
        </main>
      </div>
      {/* After the chat in the page's order, so Tab reaches the chat first; the CSS puts it on
          the left. */}
      {posterBeside && (
        // The box places the poster; the poster fills it (its own styles set its shape).
        <div className={styles.posterBeside}>{poster(styles.posterFill)}</div>
      )}
    </>
  );
}
