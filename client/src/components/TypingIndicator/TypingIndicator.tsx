/**
 * @file `TypingIndicator`: "Jimi is typing…", shown before each of Jimi's replies (FR 4.3).
 */
import { Avatar } from '../Avatar/Avatar';
import bubbleStyles from '../MessageBubble/MessageBubble.module.css';
import styles from './TypingIndicator.module.css';

/**
 * A Jimi-style bubble that says "Jimi is typing" followed by three bouncing dots.
 *
 * - It is drawn like one of Jimi's messages, so it reads as "he's about to say something".
 * - It is a list item, so `MessageList` places it after the last message and scrolls to it.
 *   Being inside the list's live region, screen readers announce "Jimi is typing" (NFR-3).
 * - Reduced motion (NFR-5): when the user asks their device for less motion, the bouncing
 *   dots are replaced by a static "…" (see the CSS).
 */
export function TypingIndicator() {
  return (
    <li className={bubbleStyles.rowJimi}>
      <Avatar className={bubbleStyles.avatar} />
      <p className={`${bubbleStyles.bubbleJimi} ${styles.typing}`}>
        Jimi is typing
        <span className={styles.ellipsis}>…</span>
        <span className={styles.dots} aria-hidden="true">
          <span className={styles.dot} />
          <span className={styles.dot} />
          <span className={styles.dot} />
        </span>
      </p>
    </li>
  );
}
