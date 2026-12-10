/**
 * @file `GiphyGif`: a GIF from GIPHY under one of Jimi's replies (FR 8.4), which only loads
 * once the user has agreed to GIPHY's cookies, with its pause button and "Powered by GIPHY".
 */
import type { GiphyGif as Gif } from '@hendrix/shared';
import { useEffect, useId, useRef } from 'react';
import { ExternalIcon } from '../SpotifyPlayer/SpotifyPlayer';
import { useGiphyConsent } from './giphyConsent';
import styles from './GiphyGif.module.css';

/**
 * GIPHY's own player page for a GIF, shown in a frame.
 * @param id The GIF's GIPHY ID.
 */
const embedUrl = (id: string) => `https://giphy.com/embed/${id}`;
/**
 * GIPHY's still picture of a GIF's first frame: a plain image that sets no cookies.
 * @param id The GIF's GIPHY ID.
 */
const stillUrl = (id: string) => `https://media.giphy.com/media/${id}/giphy_s.gif`;
/**
 * The GIF's page on GIPHY.
 * @param id The GIF's GIPHY ID.
 */
const pageUrl = (id: string) => `https://giphy.com/gifs/${id}`;

/** How long a GIF plays before it pauses itself, in ms (FR 8.4). Playing it again starts anew. */
export const GIF_PLAY_MS = 10_000;

/** Props for {@link GiphyGif}. */
export interface GiphyGifProps {
  /** The GIF, from the dialogue data. */
  gif: Gif;
  /** True to show its still first frame instead of playing it (the pause button sets this). */
  paused: boolean;
  /** Called when the user loads GIFs from this GIF's placeholder. */
  onLoadHere?: () => void;
}

/**
 * GIPHY's embedded player for one GIF, the same shape as the GIF itself.
 *
 * Cookies (PECR, like Spotify's player in FR 8.7): GIPHY's player sets a tracking cookie and
 * loads analytics as soon as it appears, so until the user agrees, a placeholder stands in
 * for it. It describes the GIF, says why it isn't loaded, and has a button to load it.
 * Agreeing once loads every GIF for the rest of the visit (`giphyConsent.ts`). Until then the
 * page makes no request to GIPHY at all.
 *
 * Pausing (WCAG SC 2.2.2, NFR-1): GIPHY's player can't be paused from outside, so while
 * paused it is swapped for GIPHY's still picture of the GIF's first frame, a plain image that
 * sets no cookies; playing again brings the player back. The button is {@link GifPauseButton},
 * which the message places beside the time.
 *
 * Accessibility: the player and the still picture are both named with the GIF's alt text from
 * the dialogue data, and the placeholder's button names the GIF too, so several GIFs can be
 * told apart (WCAG SC 2.4.6).
 */
export function GiphyGif({ gif, paused, onLoadHere }: GiphyGifProps) {
  const { allowed, allow } = useGiphyConsent();
  const noteId = useId();

  let content;
  if (!allowed) {
    content = (
      <div className={styles.placeholder}>
        <p className={styles.title}>GIF: {gif.alt}</p>
        <p id={noteId} className={styles.note}>
          GIPHY sets cookies on your device. Loading it shows GIFs here for the rest of your visit.
        </p>
        <button
          type="button"
          className={styles.load}
          aria-label={`Load GIF: ${gif.alt}`}
          aria-describedby={noteId}
          onClick={() => {
            onLoadHere?.();
            allow();
          }}
        >
          Load GIF
        </button>
      </div>
    );
  } else if (paused) {
    content = <img className={styles.media} src={stillUrl(gif.id)} alt={gif.alt} />;
  } else {
    content = (
      <iframe
        className={styles.media}
        src={embedUrl(gif.id)}
        title={`GIF: ${gif.alt}`}
        loading="lazy"
        allowFullScreen
      />
    );
  }

  return (
    <div className={styles.box} style={{ aspectRatio: `${gif.width} / ${gif.height}` }}>
      {content}
    </div>
  );
}

/** Props for {@link GifPauseButton}. */
export interface GifPauseButtonProps {
  /** The GIF it pauses, for its name. */
  gif: Gif;
  /** True while the GIF is paused: the button then plays it. */
  paused: boolean;
  /** Called to pause or play. */
  onToggle: () => void;
  /** True to take the focus when it appears: the user has just loaded GIFs from this message. */
  focusOnShow?: boolean;
}

/**
 * The GIF's pause and play button (WCAG SC 2.2.2), beside the message's time.
 *
 * - The icon is in the accent colour. Pressing it morphs the two pause bars into the play
 *   triangle (and back) in 200 ms; with reduced motion on, it just swaps (global.css).
 * - Its name says what it will do and to which GIF ("Pause GIF: a wah pedal…"), and
 *   `aria-pressed` isn't used, because the name already changes.
 * - It takes the focus when GIFs were just loaded from this message, so keyboard and
 *   screen-reader users land on the control for what appeared (NFR-2).
 */
export function GifPauseButton({
  gif,
  paused,
  onToggle,
  focusOnShow = false,
}: GifPauseButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusOnShow) ref.current?.focus();
  }, [focusOnShow]);

  const label = `${paused ? 'Play' : 'Pause'} GIF: ${gif.alt}`;
  return (
    <button
      ref={ref}
      type="button"
      className={styles.pause}
      data-paused={paused}
      aria-label={label}
      title={paused ? 'Play GIF' : 'Pause GIF'}
      onClick={onToggle}
    >
      <PausePlayIcon />
    </button>
  );
}

/**
 * The pause bars and the play triangle, drawn together; the button's `data-paused` decides
 * which shows, and the CSS animates between them. Drawn by us, so there are no licence issues
 * (NFR-22). Optically centred: the triangle's corners are at about (8, 5), (8, 19) and
 * (21, 12), so its centre of mass is at x = 12.33, and it is moved a third of a unit left to put
 * that weight in the middle. (Centring its box instead would push it visibly to the right.)
 */
function PausePlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className={styles.icon} aria-hidden="true" focusable="false">
      <g className={styles.bars} fill="currentColor">
        <rect x="6" y="5" width="4" height="14" rx="1.5" />
        <rect x="14" y="5" width="4" height="14" rx="1.5" />
      </g>
      {/* The shift is on a group, because the CSS animation's transform replaces the path's own. */}
      <g transform="translate(-0.33 0)">
        <path
          className={styles.triangle}
          d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"
          fill="currentColor"
        />
      </g>
    </svg>
  );
}

/** Props for {@link GiphyLink}. */
export interface GiphyLinkProps {
  /** The GIF to link to. */
  gif: Gif;
  /** Extra class, so the parent can place the link. */
  className?: string;
}

/**
 * "Powered by GIPHY" with an external-link icon, like "Open on Spotify": the attribution
 * GIPHY's terms ask for (NFR-22), linking to the GIF on GIPHY in a new tab. Its name says so ("Powered by GIPHY: view this GIF on GIPHY (opens in a
 * new tab)"), starting with the visible words for voice control (WCAG SC 2.5.3).
 */
export function GiphyLink({ gif, className }: GiphyLinkProps) {
  return (
    <a
      className={className ? `${styles.link} ${className}` : styles.link}
      href={pageUrl(gif.id)}
      target="_blank"
      rel="noreferrer"
      aria-label="Powered by GIPHY: view this GIF on GIPHY (opens in a new tab)"
    >
      Powered by GIPHY
      <ExternalIcon />
    </a>
  );
}
