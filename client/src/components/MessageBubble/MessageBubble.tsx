/**
 * @file `MessageBubble`: one message in the conversation, from Jimi or from the user.
 */
import { useRef } from 'react';
import { useFitBubbleToText } from '../../hooks/useFitBubbleToText';
import type { ChatMessage } from '../../types/chat';
import { formatTime } from '../../utils/formatTime';
import { Avatar } from '../Avatar/Avatar';
import { SpotifyLink, SpotifyPlayer } from '../SpotifyPlayer/SpotifyPlayer';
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
 * - The hh:mm time sits just under each bubble, on the same side as the bubble (FR 4.9).
 * - A bubble whose text wraps is no wider than its longest line (`useFitBubbleToText`).
 * - Some of Jimi's replies carry a song player under the bubble (FR 8.6, see SpotifyPlayer).
 *   It sits centred in the space beside the avatar, the same gap from the panel's right edge
 *   as the avatar column takes on the left; under it, the time stays on the left and "Open on
 *   Spotify" mirrors it on the right. Where there's room it is at least 510 px wide, still in
 *   line with the bubble, so Spotify shows its full-size album cover.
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
  const spotifyEmbed = isJimi ? message.spotifyEmbed : undefined;
  const bubbleRef = useRef<HTMLParagraphElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  useFitBubbleToText(bubbleRef, textRef, message.text);

  const time = (
    <time className={styles.time} dateTime={message.sentAt.toISOString()}>
      {formatTime(message.sentAt)}
    </time>
  );

  return (
    <li
      className={
        isJimi ? `${styles.rowJimi}${spotifyEmbed ? ` ${styles.playerRow}` : ''}` : styles.rowUser
      }
    >
      {isJimi && <Avatar className={styles.avatar} />}
      <div className={spotifyEmbed ? `${styles.stack} ${styles.playerStack}` : styles.stack}>
        <p ref={bubbleRef} className={isJimi ? styles.bubbleJimi : styles.bubbleUser}>
          <span className="visually-hidden">{isJimi ? 'Jimi: ' : 'You: '}</span>
          <span ref={textRef}>{message.text}</span>
        </p>
        {spotifyEmbed && (
          <div className={styles.spotifyPlayer}>
            <SpotifyPlayer embed={spotifyEmbed} />
          </div>
        )}
        {spotifyEmbed ? (
          <div className={styles.footer}>
            {time}
            <SpotifyLink embed={spotifyEmbed} className={styles.footerLink} />
          </div>
        ) : (
          time
        )}
      </div>
    </li>
  );
}
