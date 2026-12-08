/**
 * @file `ErrorNotice`: Jimi's in-character "something went wrong" message with a Retry
 * button, shown when a request to the server fails or takes too long (FR 6.1).
 */
import { useState } from 'react';
import { Avatar } from '../Avatar/Avatar';
import bubbleStyles from '../MessageBubble/MessageBubble.module.css';
import styles from './ErrorNotice.module.css';
import { GREETING_FAILED_LINES, REPLY_FAILED_LINES, type ErrorNoticeKind } from './errorLines';

/** Props for {@link ErrorNotice}. */
export interface ErrorNoticeProps {
  /** What failed; picks what Jimi says. */
  kind: ErrorNoticeKind;
  /** Called when the user presses Retry. */
  onRetry: () => void;
  /**
   * True when Retry can't be used right now: after a failed reply, while the message box is
   * empty or over the limit, because Retry sends what is in the box.
   */
  retryDisabled?: boolean;
}

/**
 * One of Jimi's bubbles saying, in character, that something went wrong, with a Retry button
 * under it (FR 6.1).
 *
 * - It looks exactly like one of Jimi's messages (avatar, bubble), so the conversation stays
 *   in character. The words say what happened and what to do, and the Retry button under it
 *   sets it apart from his real replies.
 * - It is a list item, so `MessageList` puts it where Jimi's reply would have gone. Being
 *   inside the list's live region, screen readers read it out when it appears (NFR-3). The
 *   focus isn't moved to it, so a user who is typing isn't interrupted.
 * - Which line Jimi says is picked at random when the notice appears, so a second failure
 *   after Retry doesn't repeat the same words.
 * - It isn't a message: it isn't kept in the conversation and has no time stamp. It goes as
 *   soon as the user retries.
 */
export function ErrorNotice({ kind, onRetry, retryDisabled = false }: ErrorNoticeProps) {
  const lines = kind === 'greeting' ? GREETING_FAILED_LINES : REPLY_FAILED_LINES;
  const [line] = useState(() => lines[Math.floor(Math.random() * lines.length)]);

  return (
    <li className={bubbleStyles.rowJimi}>
      <Avatar className={bubbleStyles.avatar} />
      <div className={bubbleStyles.stack}>
        <p className={bubbleStyles.bubbleJimi}>
          <span className="visually-hidden">Jimi: </span>
          {line}
        </p>
        <button type="button" className={styles.retry} onClick={onRetry} disabled={retryDisabled}>
          Retry
        </button>
      </div>
    </li>
  );
}
