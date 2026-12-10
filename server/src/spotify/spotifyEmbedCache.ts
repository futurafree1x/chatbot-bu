/** @file `createSpotifyEmbedCache`: keeps Spotify players in server memory (FR 8.9, NFR-7). */
import type { SpotifyEmbed } from '@hendrix/shared';
import { fallbackSpotifyEmbed, fetchSpotifyEmbed, type SpotifyItem } from './getSpotifyEmbed';

/**
 * How long a track's player details are kept: Spotify's terms allow only temporary caching,
 * and FR 8.9 sets the limit at 24 hours.
 */
export const SPOTIFY_CACHE_MS = 24 * 60 * 60 * 1000;

/**
 * How long a failed lookup is remembered before Spotify is asked again. Short, so the real
 * details arrive soon after Spotify recovers, but long enough that an outage doesn't make
 * every song reply wait for the lookup to time out.
 */
export const SPOTIFY_RETRY_MS = 60 * 1000;

/** Options for {@link createSpotifyEmbedCache}; tests replace both. */
export interface SpotifyEmbedCacheOptions {
  /** Asks Spotify for a track's player; null on failure. */
  fetchEmbed?: (item: SpotifyItem) => Promise<SpotifyEmbed | null>;
  /** The current time in ms. */
  now?: () => number;
}

interface CacheEntry {
  /** The lookup, shared by every request that arrives while it is still running. */
  result: Promise<SpotifyEmbed | null>;
  /** When to ask Spotify again, in ms. */
  expiresAt: number;
}

/**
 * Returns a lookup for a track's or album's Spotify player that keeps each answer in server
 * memory (FR 8.9), so a song reply only waits for Spotify the first time that track or album
 * comes up in a day, and every other time answers straight away (NFR-7).
 *
 * - Successful answers are kept for {@link SPOTIFY_CACHE_MS}, failures for
 *   {@link SPOTIFY_RETRY_MS}. When Spotify fails, the reply still gets the standard player.
 * - Requests for the same track while a lookup is running share it, so Spotify is asked once.
 * - Memory only: nothing is written to disk, and a server restart starts afresh.
 * - Track and album IDs come from the dialogue data, never from users, so the cache can't grow
 *   beyond the items in the data.
 * @param options Where to fetch from and what clock to use; see {@link SpotifyEmbedCacheOptions}.
 */
export function createSpotifyEmbedCache({
  fetchEmbed = fetchSpotifyEmbed,
  now = Date.now,
}: SpotifyEmbedCacheOptions = {}): (item: SpotifyItem) => Promise<SpotifyEmbed> {
  // Keyed by "track/ID" or "album/ID", so a track and an album can never share an entry.
  const entries = new Map<string, CacheEntry>();

  return async (item) => {
    const key = `${item.type}/${item.id}`;
    let entry = entries.get(key);
    if (!entry || entry.expiresAt <= now()) {
      const newEntry: CacheEntry = {
        result: fetchEmbed(item),
        expiresAt: now() + SPOTIFY_CACHE_MS,
      };
      // Once the lookup has finished: a failure is only kept for a short while.
      void newEntry.result.then((embed) => {
        if (embed === null) newEntry.expiresAt = now() + SPOTIFY_RETRY_MS;
      });
      entries.set(key, newEntry);
      entry = newEntry;
    }
    return (await entry.result) ?? fallbackSpotifyEmbed(item);
  };
}
