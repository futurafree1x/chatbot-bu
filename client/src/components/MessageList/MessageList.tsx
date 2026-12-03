/**
 * @file `MessageList`: the conversation, oldest message first.
 */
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

/**
 * Shows the messages in order.
 *
 * - The list is a `role="log"` live region with `aria-live="polite"`, so screen readers read
 *   each new message aloud once they finish what they are saying (NFR-3).
 * - While Jimi is typing, the typing indicator is the last item (FR 4.3).
 * - Scrolling to the newest message (FR 4.4) is done by the panel around the list, with
 *   `useStickToBottom` in `App`.
 * - Messages start at the bottom of the panel and push older ones up, as in messaging apps.
 *   (`margin-top: auto` in the CSS; the Conversation panel in `App` does the scrolling.)
 */
export function MessageList({ messages, isTyping = false }: MessageListProps) {
  return (
    <div className={styles.log} role="log" aria-live="polite" aria-label="Messages">
      <ol className={styles.list}>
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isTyping && <TypingIndicator />}
      </ol>
    </div>
  );
}
