/**
 * @file `SpotifyPlayer`: the song player under some of Jimi's replies (FR 8.6), which only
 * loads once the user has agreed to Spotify's cookies (FR 8.7).
 */
import type { SpotifyEmbed } from '@hendrix/shared';
import { useEffect, useId, useRef, useState } from 'react';
import { useSpotifyConsent } from './spotifyConsent';
import styles from './SpotifyPlayer.module.css';

/** Height of Spotify's compact track player, in px. The placeholder keeps the same height. */
export const PLAYER_HEIGHT = 152;

/** Props for {@link SpotifyPlayer}. */
export interface SpotifyPlayerProps {
  /** The player for the song Jimi is talking about, from the server. */
  embed: SpotifyEmbed;
}

/**
 * Spotify's embedded player for one track. (Its "Open on Spotify" link is {@link SpotifyLink},
 * which the message places beside the time.)
 *
 * Cookies (FR 8.7, PECR): Spotify's player sets its own cookies as soon as it loads, so until
 * the user agrees, a placeholder stands in for it. It names the song, says why the player
 * isn't loaded, and has a button to load it. Agreeing once loads every player in the
 * conversation for the rest of the visit (see `spotifyConsent.ts`). Until then the page makes
 * no request to Spotify at all.
 *
 * - The placeholder is at least the player's height, so the conversation barely moves when it
 *   loads (it grows on narrow screens rather than cut off its text).
 * - Keyboard (NFR-2): pressing the button moves focus to the player that replaces it, so
 *   keyboard and screen-reader users carry on from the same place.
 * - The button's name includes the song ("Load Spotify player: Purple Haze"), so several
 *   players in one conversation can be told apart (WCAG SC 2.4.6), and it starts with the
 *   visible words for voice control (WCAG SC 2.5.3).
 */
export function SpotifyPlayer({ embed }: SpotifyPlayerProps) {
  const { allowed, allow } = useSpotifyConsent();
  // True if the user loaded the players from this placeholder, so focus moves to its player.
  const [loadedHere, setLoadedHere] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const noteId = useId();

  useEffect(() => {
    if (allowed && loadedHere) iframeRef.current?.focus();
  }, [allowed, loadedHere]);

  return (
    <div className={styles.player}>
      {allowed ? (
        <iframe
          ref={iframeRef}
          className={styles.frame}
          src={embed.src}
          title={`Spotify player: ${embed.title}`}
          height={PLAYER_HEIGHT}
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <div className={styles.placeholder} style={{ minHeight: PLAYER_HEIGHT }}>
          <p className={styles.title}>{embed.title}</p>
          <p id={noteId} className={styles.note}>
            Spotify&apos;s player sets cookies on your device. Loading it plays songs here for the
            rest of your visit.
          </p>
          <button
            type="button"
            className={styles.load}
            aria-label={`Load Spotify player: ${embed.title}`}
            aria-describedby={noteId}
            onClick={() => {
              setLoadedHere(true);
              allow();
            }}
          >
            Load Spotify player
          </button>
        </div>
      )}
    </div>
  );
}

/** Props for {@link SpotifyLink}. */
export interface SpotifyLinkProps {
  /** The player whose track to link to. */
  embed: SpotifyEmbed;
  /** Extra class, so the parent can place the link. */
  className?: string;
}

/**
 * "Open on Spotify" with an external-link icon: opens the track on Spotify in a new tab.
 *
 * It links back to Spotify for the song title shown in the placeholder (Spotify Developer
 * Policy II.4.2), and lets users hear the song without loading Spotify's player here.
 *
 * - Its name adds the song and that it opens a new tab ("Open on Spotify: Purple Haze (opens
 *   in a new tab)"), starting with the visible words for voice control (WCAG SC 2.5.3).
 */
export function SpotifyLink({ embed, className }: SpotifyLinkProps) {
  const trackUrl = `https://open.spotify.com${new URL(embed.src).pathname.replace('/embed/', '/')}`;
  return (
    <a
      className={className ? `${styles.link} ${className}` : styles.link}
      href={trackUrl}
      target="_blank"
      rel="noreferrer"
      aria-label={`Open on Spotify: ${embed.title} (opens in a new tab)`}
    >
      Open on Spotify
      <ExternalIcon />
    </a>
  );
}

/**
 * A box with an arrow leaving its corner, one em square. Drawn by us, so there are no licence
 * issues (NFR-22). Also used by "Powered by GIPHY" (GiphyGif).
 */
export function ExternalIcon() {
  return (
    <svg viewBox="0 0 16 16" className={styles.icon} aria-hidden="true" focusable="false">
      <path
        d="M9.5 2.5h4v4M13.5 2.5 7.5 8.5M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
