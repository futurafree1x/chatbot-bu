/**
 * @file `MessageList`: the conversation, oldest message first.
 */
import type { ChatMessage } from '../../types/chat';
import { ErrorNotice } from '../ErrorNotice/ErrorNotice';
import type { ErrorNoticeKind } from '../ErrorNotice/errorLines';
import { MessageBubble } from '../MessageBubble/MessageBubble';
import { TypingIndicator } from '../TypingIndicator/TypingIndicator';
import styles from './MessageList.module.css';

/** Props for {@link MessageList}. */
export interface MessageListProps {
  /** Every message so far, oldest first (FR 4.2). */
  messages: readonly ChatMessage[];
  /** True while Jimi's next reply is on its way: shows "Jimi is typing…" (FR 4.3). */
  isTyping?: boolean;
  /** What failed, if anything: shows Jimi's error notice with a Retry button (FR 6.1). */
  error?: ErrorNoticeKind | null;
  /** Called when the user presses the notice's Retry button. */
  onRetry?: () => void;
  /** True when the notice's Retry button can't be used right now. */
  retryDisabled?: boolean;
}

/**
 * Shows the messages in order.
 *
 * - The list is a `role="log"` live region with `aria-live="polite"`, so screen readers read
 *   each new message aloud once they finish what they are saying (NFR-3).
 * - While Jimi is typing, the typing indicator is the last item (FR 4.3). If a request
 *   failed, Jimi's error notice is the last item instead, with its Retry button (FR 6.1).
 * - Scrolling to the newest message (FR 4.4) is done by the panel around the list, with
 *   `useStickToBottom` in `App`.
 * - Messages start at the bottom of the panel and push older ones up, as in messaging apps.
 *   (`margin-top: auto` in the CSS; the Conversation panel in `App` does the scrolling.)
 */
export function MessageList({
  messages,
  isTyping = false,
  error = null,
  onRetry = () => {},
  retryDisabled = false,
}: MessageListProps) {
  return (
    <div className={styles.log} role="log" aria-live="polite" aria-label="Messages">
      <ol className={styles.list}>
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {isTyping && <TypingIndicator />}
        {error && !isTyping && (
          // Keyed by kind so a different failure gets a fresh line.
          <ErrorNotice key={error} kind={error} onRetry={onRetry} retryDisabled={retryDisabled} />
        )}
      </ol>
    </div>
  );
}
