/**
 * @file `MessageList`: the conversation, oldest message first.
 */
import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../../types/chat';
import { MessageBubble } from '../MessageBubble/MessageBubble';
import { TypingIndicator } from '../TypingIndicator/TypingIndicator';
import styles from './MessageList.module.css';

/** Props for {@link MessageList}. */
export interface MessageListProps {
  /** Every message so far, oldest first (FR 4.2). */
  messages: readonly ChatMessage[];
  /** True while Jimi's next reply is on its way: shows "Jimi is typing…" (FR 4.3). */
  isTyping?: boolean;
}

/** True when the user has asked their device for less motion (NFR-5). */
function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Shows the messages in order and keeps the newest one in view.
 *
 * - The list is a `role="log"` live region with `aria-live="polite"`, so screen readers read
 *   each new message aloud once they finish what they are saying (NFR-3).
 * - While Jimi is typing, the typing indicator is the last item (FR 4.3).
 * - After a message or the typing indicator is added, the end of the list is scrolled into
 *   view (FR 4.4). The scroll is smooth, or instant when the user prefers reduced motion.
 * - Messages start at the bottom of the panel and push older ones up, as in messaging apps.
 *   (`margin-top: auto` in the CSS; the Conversation panel in `App` does the scrolling.)
 */
export function MessageList({ messages, isTyping = false }: MessageListProps) {
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    // `?.` because test environments (jsdom) don't implement scrollIntoView.
    endRef.current?.scrollIntoView?.({
      block: 'end',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [messages.length, isTyping]);

  return (
    <div className={styles.log} role="log" aria-live="polite" aria-label="Messages">
      <ol className={styles.list}>
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isTyping && <TypingIndicator />}
        {/* An empty marker after the last message: the target for scrolling into view. */}
        <li ref={endRef} className={styles.end} aria-hidden="true" />
      </ol>
    </div>
  );
}
