/**
 * @file `MessageBubble`: one message in the conversation, from Jimi or from the user.
 */
import type { ChatMessage } from '../../types/chat';
import { formatTime } from '../../utils/formatTime';
import { Avatar } from '../Avatar/Avatar';
import styles from './MessageBubble.module.css';

/** Props for {@link MessageBubble}. */
export interface MessageBubbleProps {
  /** The message to show. */
  message: ChatMessage;
}

/**
 * Shows one message as a speech bubble (FR 4.2):
 * - Jimi's messages sit on the left, with his avatar beside them.
 * - The user's messages sit on the right, in the user-bubble colour, without an avatar.
 * - Each bubble ends with its hh:mm time in the bottom-right corner (FR 4.9).
 *
 * Accessibility:
 * - A visually hidden "Jimi:" or "You:" starts each message, so screen readers say who is
 *   speaking; side and colour alone don't reach them (WCAG SC 1.3.1, 1.4.1).
 * - The time is a `<time>` element with a machine-readable `dateTime`.
 *
 * Security (NFR-13): the text is rendered as a plain React text child, so any HTML a user
 * types, such as `<script>`, is shown as literal characters and never runs.
 */
export function MessageBubble({ message }: MessageBubbleProps) {
  const isJimi = message.author === 'jimi';
  return (
    <li className={isJimi ? styles.rowJimi : styles.rowUser}>
      {isJimi && <Avatar className={styles.avatar} />}
      <p className={isJimi ? styles.bubbleJimi : styles.bubbleUser}>
        <span className="visually-hidden">{isJimi ? 'Jimi: ' : 'You: '}</span>
        {message.text}
        <time className={styles.time} dateTime={message.sentAt.toISOString()}>
          {formatTime(message.sentAt)}
        </time>
      </p>
    </li>
  );
}
