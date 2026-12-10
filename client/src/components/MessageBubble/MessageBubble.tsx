/**
 * @file `MessageBubble`: one message in the conversation, from Jimi or from the user.
 */
import type { ImageCredit } from '@hendrix/shared';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useFitBubbleToText } from '../../hooks/useFitBubbleToText';
import type { ChatMessage } from '../../types/chat';
import { formatTime } from '../../utils/formatTime';
import { prefersReducedMotion } from '../../utils/prefersReducedMotion';
import { Avatar } from '../Avatar/Avatar';
import { GIF_PLAY_MS, GifPauseButton, GiphyGif, GiphyLink } from '../GiphyGif/GiphyGif';
import { useGiphyConsent } from '../GiphyGif/giphyConsent';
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
 * - Other parts can follow, in this order after the song player: a GIF from GIPHY, with its
 *   pause button and "Powered by GIPHY" under it (FR 8.4), which pauses itself after 10
 *   seconds of playing; an emoji on its own, shown large with no bubble, as messaging apps do
 *   when an emoji is sent alone (FR 8.5); and a picture (FR 8.10), credited under it. A message has one time,
 *   under its last part; under an emoji, the two are centred on each other.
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
  const emoji = isJimi ? message.emoji : undefined;
  const image = isJimi ? message.image : undefined;
  const gif = isJimi ? message.gif : undefined;
  const bubbleRef = useRef<HTMLParagraphElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  useFitBubbleToText(bubbleRef, textRef, message.text);

  // The GIF starts paused for users who asked their device for less motion (FR 8.4, NFR-5).
  const [gifPaused, setGifPaused] = useState(prefersReducedMotion);
  // True once GIFs were loaded from this message's placeholder: its pause button takes focus.
  const [gifLoadedHere, setGifLoadedHere] = useState(false);
  const { allowed: giphyAllowed } = useGiphyConsent();

  const time = (
    <time className={styles.time} dateTime={message.sentAt.toISOString()}>
      {formatTime(message.sentAt)}
    </time>
  );

  // A GIF pauses itself after playing for a while; playing it again starts a new stretch
  // (FR 8.4). Any pause, by the user or by this, cancels the timer.
  useEffect(() => {
    if (!gif || !giphyAllowed || gifPaused) return;
    const timer = setTimeout(() => setGifPaused(true), GIF_PLAY_MS);
    return () => clearTimeout(timer);
  }, [gif, giphyAllowed, gifPaused]);

  // The parts under the text come in a set order: song player, GIF, emoji, picture. The
  // one time goes under whichever of them comes last (or under the text if there are none).
  const imageIsLast = Boolean(image);
  const emojiIsLast = Boolean(emoji) && !image;
  const gifIsLast = Boolean(gif) && !emoji && !image;
  const spotifyIsLast = Boolean(spotifyEmbed) && !gif && !emoji && !image;
  const textIsLast = !spotifyEmbed && !gif && !emoji && !image;

  // Under a GIF: the time (if the GIF is the last part) and its pause button on the left,
  // "Powered by GIPHY" on the right.
  const gifBar = gif && (
    <div className={styles.footer}>
      <span className={styles.footerStart}>
        {gifIsLast && time}
        {giphyAllowed && (
          <GifPauseButton
            gif={gif}
            paused={gifPaused}
            onToggle={() => setGifPaused((paused) => !paused)}
            focusOnShow={gifLoadedHere}
          />
        )}
      </span>
      <GiphyLink gif={gif} className={styles.footerLink} />
    </div>
  );

  let stackClass = styles.stack;
  if (spotifyEmbed) stackClass += ` ${styles.playerStack}`;
  else if (gif || image) stackClass += ` ${styles.mediaStack}`;

  return (
    <li
      className={
        isJimi ? `${styles.rowJimi}${spotifyEmbed ? ` ${styles.playerRow}` : ''}` : styles.rowUser
      }
    >
      {isJimi && <Avatar className={styles.avatar} />}
      <div className={stackClass}>
        <p ref={bubbleRef} className={isJimi ? styles.bubbleJimi : styles.bubbleUser}>
          <span className="visually-hidden">{isJimi ? 'Jimi: ' : 'You: '}</span>
          <span ref={textRef}>{message.text}</span>
        </p>
        {spotifyEmbed && (
          <>
            <div className={styles.spotifyPlayer}>
              <SpotifyPlayer embed={spotifyEmbed} />
            </div>
            {/* Under the song player: the time (if it is the last part), "Open on Spotify". */}
            <div className={styles.footer}>
              {spotifyIsLast && time}
              <SpotifyLink embed={spotifyEmbed} className={styles.footerLink} />
            </div>
          </>
        )}
        {gif && (
          // As wide as the GIF itself, but no wider than 20rem or the column.
          <div className={styles.gif} style={{ width: `min(100%, ${gif.width}px, 20rem)` }}>
            <GiphyGif gif={gif} paused={gifPaused} onLoadHere={() => setGifLoadedHere(true)} />
            {gifBar}
          </div>
        )}
        {emoji &&
          (emojiIsLast ? (
            // The emoji and the time under it, centred on each other.
            <div className={styles.emojiBlock}>
              <p className={styles.emoji}>{emoji}</p>
              {time}
            </div>
          ) : (
            <p className={styles.emoji}>{emoji}</p>
          ))}
        {image && (
          <div className={styles.figure}>
            <img
              className={styles.image}
              src={image.src}
              alt={image.alt}
              width={480}
              height={480}
            />
            {/* Under the picture, like under a song player: the time on the left, the
                credit on the right. */}
            <div className={`${styles.footer} ${styles.imageFooter}`}>
              {imageIsLast && time}
              <ImageCredits credits={image.credits} />
            </div>
          </div>
        )}
        {textIsLast && time}
      </div>
    </li>
  );
}

/**
 * The credit under a picture (NFR-22): "Image: author, licence", for each photo it is made
 * from (photos under the same licence share it: "Image: author, author, licence"), on the right of the line with the time, like "Open on Spotify" under a song player. Creative Commons licences ask for this where people see the picture, so it is shown
 * here as well as in `client/public/images/CREDITS.md`. The author links to the picture's
 * source page and the licence to its terms, both in a new tab, which their names say (starting
 * with the visible words, for voice control, WCAG SC 2.5.3).
 * @param props The props.
 * @param props.credits Who made the picture, and under what licence.
 */
function ImageCredits({ credits }: { credits: readonly ImageCredit[] }) {
  // Photos under the same licence share it: "CasinoKat, Sellenman, CC BY-SA 3.0", which is
  // shorter than naming the licence twice, so the credit fits in fewer lines.
  const groups: ImageCredit[][] = [];
  for (const credit of credits) {
    const last = groups.at(-1);
    if (last && last[0].licence === credit.licence) last.push(credit);
    else groups.push([credit]);
  }

  return (
    <p className={styles.credit}>
      Image:{' '}
      {groups.map((group, index) => {
        const { licence, licenceUrl } = group[0];
        return (
          <Fragment key={group[0].source}>
            {index > 0 && '; '}
            {group.map((credit, n) => (
              <Fragment key={credit.source}>
                {n > 0 && ', '}
                <a
                  href={credit.source}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${credit.author} (opens in a new tab)`}
                >
                  {credit.author}
                </a>
              </Fragment>
            ))}
            ,{' '}
            {licenceUrl ? (
              <a
                className={styles.licence}
                href={licenceUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`${licence} (opens in a new tab)`}
              >
                {licence}
              </a>
            ) : (
              <span className={styles.licence}>{licence}</span>
            )}
          </Fragment>
        );
      })}
    </p>
  );
}
