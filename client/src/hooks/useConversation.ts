/**
 * @file `useConversation`: the conversation's state. For now it loads Jimi's greeting; step 7
 * adds sending messages, and step 9 adds error handling with Retry.
 */
import { useEffect, useRef, useState } from 'react';
import type { ChatApi } from '../api';
import type { ChatMessage } from '../types/chat';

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
 * Holds the conversation and shows Jimi's opening greeting when the page opens (FR 4.1).
 *
 * - The greeting comes from the backend (`GET /api/start`), so the team can change it in the
 *   dialogue data without touching the client.
 * - Like every reply, it is preceded by "Jimi is typing…" (FR 4.3). The indicator stays until
 *   both the answer has arrived and a random 1–3 s typing time has passed, so a fast
 *   server still looks like someone typing, and a slow one never shows an empty chat.
 * - Its timestamp is the moment it appears on screen (FR 4.9).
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

  useEffect(() => {
    // If the component unmounts before the greeting arrives (or React's development mode
    // runs this effect twice), ignore the late answer instead of adding a second greeting.
    let cancelled = false;

    Promise.all([api.start(), wait(typingDelay())]).then(
      ([start]) => {
        if (cancelled) return;
        const greeting: ChatMessage = {
          id: `m${nextId.current++}`,
          author: 'jimi',
          text: start.greeting,
          sentAt: new Date(),
        };
        setMessages([greeting]);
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
  }, [api, typingDelay]);

  return { messages, status, isTyping };
}
