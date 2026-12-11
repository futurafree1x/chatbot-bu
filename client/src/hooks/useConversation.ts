/**
 * @file `useConversation`: the conversation's state. It loads Jimi's greeting and sends the
 * user's messages, and lets the user retry when the server fails (FR 6.1).
 */
import { MAX_DISCUSSED_INTENTS, MESSAGE_MAX_LENGTH, type TopicArea } from '@hendrix/shared';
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
 * Waits for a request and for the typing time, whichever is longer, then settles as the
 * request did. A failure waits for the typing time too, so pressing Retry while the server is
 * still down shows "Jimi is typing" again before the notice comes back, rather than the
 * notice flickering and looking as if Retry did nothing.
 * @param request The request to the server.
 * @param ms The typing time, in milliseconds.
 */
async function withTypingTime<T>(request: Promise<T>, ms: number): Promise<T> {
  const [result] = await Promise.allSettled([request, wait(ms)]);
  if (result.status === 'rejected') throw result.reason;
  return result.value;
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
 * - `error`: the greeting couldn't be loaded. The chat shows a notice with a Retry button
 *   (FR 6.1), which calls {@link Conversation.retryGreeting}.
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
   * True when the last message got no reply (a network error, a server error, or no answer
   * within 5 seconds). Its bubble has been taken away and its text handed to `onReplyFailed`,
   * and the chat shows a notice with a Retry button (FR 6.1). Sending again clears it.
   */
  replyFailed: boolean;
  /**
   * Sends the user's message and fetches Jimi's reply (FR 1.4, FR 5.2). The text is trimmed
   * first. Does nothing if the trimmed text is empty or too long (FR 1.1, FR 1.3), if the
   * greeting hasn't arrived, or if a reply is still on its way (FR 6.2). After a failed reply
   * this is also how the user retries.
   */
  send: (text: string) => void;
  /** Loads the greeting again after it failed (FR 6.1). Does nothing at any other time. */
  retryGreeting: () => void;
  /** The topic areas, from the greeting (FR 7.2); empty until it has loaded. */
  areas: TopicArea[];
}

/** Options for {@link useConversation}. */
export interface ConversationOptions {
  /**
   * Returns how long to show "Jimi is typing…" before a reply, in milliseconds. Defaults to
   * {@link randomTypingDelay}; tests pass `() => 0`. Must be a stable function (defined once,
   * not inline), or the greeting is loaded again on every render.
   */
  typingDelay?: () => number;
  /**
   * Called with the user's message when it got no reply, after its bubble has been taken
   * away, so `App` can put the text back in the message box for a retry (FR 6.1).
   */
  onReplyFailed?: (text: string) => void;
  /**
   * Which version of Jimi's tour poster message suits the screen when it is due (FR 7.2):
   * `wide` with the poster beside the chat, `narrow` with it in the menu. Defaults to `wide`.
   * Must be a stable function, like `typingDelay`.
   */
  tourIntroLayout?: () => 'wide' | 'narrow';
}

/** The default {@link ConversationOptions.tourIntroLayout}. */
const wideLayout = () => 'wide' as const;

/**
 * Holds the conversation: Jimi's opening greeting (FR 4.1), then each message the user sends
 * and Jimi's reply to it.
 *
 * - The greeting comes from the backend (`GET /api/start`), so the team can change it in the
 *   dialogue data without touching the client.
 * - If the server sends one, Jimi's message about the tour poster follows the greeting, after
 *   another typing pause, in the version for the screen it is shown on (FR 7.2). Sending
 *   waits until it has arrived (FR 6.2).
 * - The user's message appears straight away, stamped with the time it was sent (FR 4.9).
 *   Then "Jimi is typing…" shows until both the reply has arrived and a random 1–3 s typing
 *   time has passed (FR 4.3), so a fast server still looks like someone typing. The greeting
 *   works the same way. Each reply is stamped when it appears.
 * - Only one reply can be on its way at a time (FR 6.2), so replies always follow their
 *   questions in order.
 * - Each picture, GIF and emoji is shown only the first time a reply brings it: the same one
 *   can be attached to several replies in the dialogue data, but once it has appeared, later
 *   replies come without it (FR 8.4, FR 8.5, FR 8.10). Song players can repeat.
 * - Each request carries the intents discussed so far (FR 5.6), which the server uses for
 *   follow-up questions and to know when every topic is covered (FR 7.3).
 * - Each of Jimi's replies keeps its topic area (`areaId`), so the tour poster can show which
 *   topics have been explored (FR 7.2). The areas themselves come with the greeting.
 * - When the server says a reply completes every topic, Jimi's one-off closing message follows
 *   it as a message of its own: "Jimi is typing" shows again for a typing pause after the
 *   reply, then the closing appears (FR 7.3). Sending stays blocked until it has (FR 6.2).
 * - If a request fails or takes longer than 5 seconds (the API client's time limit), the
 *   typing indicator goes and the chat shows an error notice with a Retry button (FR 6.1).
 *   A failed greeting is loaded again by `retryGreeting`. A failed message is taken out of
 *   the conversation and handed back through `onReplyFailed`, so the user can send it again
 *   from the message box; until they do, `replyFailed` is true.
 * - Everything is held in React state only, so a refresh starts a new conversation (FR 4.5)
 *   and nothing is saved in the browser (NFR-23).
 * @param api Where to load data from: the real server or the mock (see `src/api`).
 * @param options Timing options; see {@link ConversationOptions}.
 * @param options.typingDelay Returns the typing time before a reply, in ms.
 * @param options.onReplyFailed Gets back the text of a message that got no reply.
 * @param options.tourIntroLayout Which version of the tour poster message to show.
 */
export function useConversation(
  api: ChatApi,
  {
    typingDelay = randomTypingDelay,
    onReplyFailed,
    tourIntroLayout = wideLayout,
  }: ConversationOptions = {},
): Conversation {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ConversationStatus>('loading');
  const [isTyping, setIsTyping] = useState(true);
  const [replyFailed, setReplyFailed] = useState(false);
  const [areas, setAreas] = useState<TopicArea[]>([]);
  // Goes up by one for each Retry after a failed greeting, which runs the loading effect again.
  const [greetingAttempt, setGreetingAttempt] = useState(0);
  // Message ids only need to be unique within this page visit, so a counter is enough.
  const nextId = useRef(1);
  // Intents Jimi has talked about so far, oldest first (FR 5.6). A ref, not state, because
  // nothing on screen shows it; it is only read when the next message is sent.
  const discussedIntentIds = useRef<string[]>([]);
  // Every picture, GIF and emoji shown so far, so none is shown twice (FR 8.4, FR 8.5, FR 8.10).
  // Keys like "image:/images/x.webp", "gif:ID" and "emoji:🎶". A ref, like the intents above.
  const shownMedia = useRef(new Set<string>());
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

    withTypingTime(api.start(), typingDelay()).then(
      (start) => {
        if (cancelled) return;
        setMessages([newMessage('jimi', start.greeting)]);
        setAreas(start.areas);
        setStatus('ready');
        const { tourIntro } = start;
        if (!tourIntro) {
          setIsTyping(false);
          return;
        }
        // "Jimi is typing" stays up for his second message, about the tour poster (FR 7.2).
        void wait(typingDelay()).then(() => {
          if (cancelled) return;
          const intro = newMessage('jimi', tourIntro[tourIntroLayout()]);
          setMessages((previous) => [...previous, intro]);
          setIsTyping(false);
        });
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
    // greetingAttempt isn't read inside, but a new value means "load it again" (Retry).
  }, [api, typingDelay, tourIntroLayout, newMessage, greetingAttempt]);

  const retryGreeting = useCallback(() => {
    if (status !== 'error') return;
    setStatus('loading');
    setIsTyping(true);
    setGreetingAttempt((attempt) => attempt + 1);
  }, [status]);

  const send = useCallback(
    (text: string) => {
      const message = text.trim();
      if (message.length === 0 || message.length > MESSAGE_MAX_LENGTH) return;
      if (status !== 'ready' || replyPending.current) return;

      replyPending.current = true;
      const sent = newMessage('user', message);
      setMessages((previous) => [...previous, sent]);
      setReplyFailed(false);
      setIsTyping(true);

      const request = { message, discussedIntentIds: discussedIntentIds.current };
      withTypingTime(api.sendMessage(request), typingDelay())
        .then(
          (response) => {
            if (!mounted.current) return;
            if (response.intentId !== null) {
              discussedIntentIds.current = addDiscussedIntent(
                discussedIntentIds.current,
                response.intentId,
              );
            }
            const reply = newMessage('jimi', response.reply);
            if (response.intentId !== null) reply.intentId = response.intentId;
            if (response.areaId !== null) reply.areaId = response.areaId;
            if (response.spotifyEmbed) reply.spotifyEmbed = response.spotifyEmbed;
            // A picture, GIF or emoji already shown earlier in the conversation is left out;
            // the rest of the reply still appears.
            const firstTime = (key: string) => {
              if (shownMedia.current.has(key)) return false;
              shownMedia.current.add(key);
              return true;
            };
            if (response.emoji && firstTime(`emoji:${response.emoji}`))
              reply.emoji = response.emoji;
            if (response.image && firstTime(`image:${response.image.src}`)) {
              reply.image = response.image;
            }
            if (response.gif && firstTime(`gif:${response.gif.id}`)) reply.gif = response.gif;
            setMessages((previous) => [...previous, reply]);

            // The closing message: "Jimi is typing" stays up under the reply for another
            // typing pause, then it arrives as a message of its own (FR 7.3).
            const { closing } = response;
            if (!closing) return undefined;
            return wait(typingDelay()).then(() => {
              if (mounted.current)
                setMessages((previous) => [...previous, newMessage('jimi', closing)]);
            });
          },
          () => {
            if (!mounted.current) return;
            // Take the unanswered message out and hand its text back for a retry (FR 6.1).
            setMessages((previous) => previous.filter((m) => m.id !== sent.id));
            setReplyFailed(true);
            onReplyFailed?.(message);
          },
        )
        .finally(() => {
          replyPending.current = false;
          if (mounted.current) setIsTyping(false);
        });
    },
    [api, typingDelay, status, newMessage, onReplyFailed],
  );

  return { messages, status, isTyping, replyFailed, send, retryGreeting, areas };
}
