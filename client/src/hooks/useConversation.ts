/**
 * @file `useConversation`: the conversation's state. It loads Jimi's greeting and sends the
 * user's messages; step 9 adds error handling with Retry.
 */
import { MAX_DISCUSSED_INTENTS, MESSAGE_MAX_LENGTH } from '@hendrix/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatApi } from '../api';
import type { Author, ChatMessage } from '../types/chat';

/** Shortest and longest time "Jimi is typing…" is shown before a reply (FR 4.3). */
export const TYPING_MIN_MS = 1000;
/** See {@link TYPING_MIN_MS}. */
export const TYPING_MAX_MS = 3000;

/** A random typing time between {@link TYPING_MIN_MS} and {@link TYPING_MAX_MS}. */
export function randomTypingDelay(): number {
  return TYPING_MIN_MS + Math.random() * (TYPING_MAX_MS - TYPING_MIN_MS);
}

/**
 * Resolves after a pause.
 * @param ms How long to wait, in milliseconds.
 */
function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Adds an intent to the end of the "discussed so far" list the server needs (FR 5.6).
 *
 * The contract wants the list oldest to newest with no repeats, so an intent that comes up
 * again moves to the end (the server reads the last one as the previous topic, for follow-ups
 * such as "tell me more"). The list is capped at the contract's limit by dropping the oldest.
 * @param ids The list so far.
 * @param intentId The intent the latest reply matched.
 */
export function addDiscussedIntent(ids: readonly string[], intentId: string): string[] {
  return [...ids.filter((id) => id !== intentId), intentId].slice(-MAX_DISCUSSED_INTENTS);
}

/**
 * Where the conversation is up to:
 * - `loading`: waiting for the greeting.
 * - `ready`: the greeting is shown; the user can chat.
 * - `error`: the greeting couldn't be loaded. Step 9 shows a notice and a Retry button.
 */
export type ConversationStatus = 'loading' | 'ready' | 'error';

/** What {@link useConversation} returns. */
export interface Conversation {
  /** Every message so far, oldest first. */
  messages: ChatMessage[];
  /** Where the conversation is up to. */
  status: ConversationStatus;
  /**
   * True while Jimi's next message is on its way: the typing indicator is shown, and the user
   * can't send another message until the reply appears (FR 6.2). They may keep typing.
   */
  isTyping: boolean;
  /**
   * Sends the user's message and fetches Jimi's reply (FR 1.4, FR 5.2). The text is trimmed
   * first. Does nothing if the trimmed text is empty or too long (FR 1.1, FR 1.3), if the
   * greeting hasn't arrived, or if a reply is still on its way (FR 6.2).
   */
  send: (text: string) => void;
}

/** Options for {@link useConversation}. */
export interface ConversationOptions {
  /**
   * Returns how long to show "Jimi is typing…" before a reply, in milliseconds. Defaults to
   * {@link randomTypingDelay}; tests pass `() => 0`. Must be a stable function (defined once,
   * not inline), or the greeting is loaded again on every render.
   */
  typingDelay?: () => number;
}

/**
 * Holds the conversation: Jimi's opening greeting (FR 4.1), then each message the user sends
 * and Jimi's reply to it.
 *
 * - The greeting comes from the backend (`GET /api/start`), so the team can change it in the
 *   dialogue data without touching the client.
 * - The user's message appears straight away, stamped with the time it was sent (FR 4.9).
 *   Then "Jimi is typing…" shows until both the reply has arrived and a random 1–3 s typing
 *   time has passed (FR 4.3), so a fast server still looks like someone typing. The greeting
 *   works the same way. Each reply is stamped when it appears.
 * - Only one reply can be on its way at a time (FR 6.2), so replies always follow their
 *   questions in order.
 * - Each request carries the intents discussed so far (FR 5.6), which the server uses for
 *   follow-up questions and to know when every topic is covered (FR 7.3).
 * - Everything is held in React state only, so a refresh starts a new conversation (FR 4.5)
 *   and nothing is saved in the browser (NFR-23).
 * @param api Where to load data from: the real server or the mock (see `src/api`).
 * @param options Timing options; see {@link ConversationOptions}.
 * @param options.typingDelay Returns the typing time before a reply, in ms.
 */
export function useConversation(
  api: ChatApi,
  { typingDelay = randomTypingDelay }: ConversationOptions = {},
): Conversation {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ConversationStatus>('loading');
  const [isTyping, setIsTyping] = useState(true);
  // Message ids only need to be unique within this page visit, so a counter is enough.
  const nextId = useRef(1);
  // Intents Jimi has talked about so far, oldest first (FR 5.6). A ref, not state, because
  // nothing on screen shows it; it is only read when the next message is sent.
  const discussedIntentIds = useRef<string[]>([]);
  // Set the moment a message is sent, before React re-renders, so even two Enter presses in
  // the same instant can't send twice (FR 6.2).
  const replyPending = useRef(false);
  // False once the component has gone, so a late reply isn't added to a dead conversation.
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Builds a message stamped with the current time (FR 4.9). */
  const newMessage = useCallback(
    (author: Author, text: string): ChatMessage => ({
      id: `m${nextId.current++}`,
      author,
      text,
      sentAt: new Date(),
    }),
    [],
  );

  useEffect(() => {
    // If the component unmounts before the greeting arrives (or React's development mode
    // runs this effect twice), ignore the late answer instead of adding a second greeting.
    let cancelled = false;

    Promise.all([api.start(), wait(typingDelay())]).then(
      ([start]) => {
        if (cancelled) return;
        setMessages([newMessage('jimi', start.greeting)]);
        setStatus('ready');
        setIsTyping(false);
      },
      () => {
        if (cancelled) return;
        setStatus('error');
        setIsTyping(false);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [api, typingDelay, newMessage]);

  const send = useCallback(
    (text: string) => {
      const message = text.trim();
      if (message.length === 0 || message.length > MESSAGE_MAX_LENGTH) return;
      if (status !== 'ready' || replyPending.current) return;

      replyPending.current = true;
      setMessages((previous) => [...previous, newMessage('user', message)]);
      setIsTyping(true);

      const request = { message, discussedIntentIds: discussedIntentIds.current };
      Promise.all([api.sendMessage(request), wait(typingDelay())])
        .then(
          ([response]) => {
            if (!mounted.current) return;
            if (response.intentId !== null) {
              discussedIntentIds.current = addDiscussedIntent(
                discussedIntentIds.current,
                response.intentId,
              );
            }
            // Step 11 adds the topic progress (response.areaId) and the closing message.
            const reply = newMessage('jimi', response.reply);
            if (response.spotifyEmbed) reply.spotifyEmbed = response.spotifyEmbed;
            setMessages((previous) => [...previous, reply]);
          },
          () => {
            // Step 9 shows an in-character error and a Retry button here (FR 6.1). Until then
            // the typing indicator just goes away, so the user can try again.
          },
        )
        .finally(() => {
          replyPending.current = false;
          if (mounted.current) setIsTyping(false);
        });
    },
    [api, typingDelay, status, newMessage],
  );

  return { messages, status, isTyping, send };
}
