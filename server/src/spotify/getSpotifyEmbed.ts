/** @file Looks up a track's Spotify player through Spotify's oEmbed endpoint (FR 8.6). */
import { SpotifyEmbedSchema, type SpotifyEmbed } from '@hendrix/shared';
import { z } from 'zod';

const SpotifyOEmbedSchema = z.object({
  provider_name: z.literal('Spotify'),
  html: z.string(),
  title: z.string(),
});

/** A track or an album on Spotify, as the dialogue data names it (FR 8.3). */
export interface SpotifyItem {
  /** Whether it is a single track or a whole album. */
  type: 'track' | 'album';
  /** Its Spotify ID, from the dialogue data. */
  id: string;
}

/**
 * The Spotify item a reply variant or an intent names, if any: `spotifyTrackId` or
 * `spotifyAlbumId` in the dialogue data (the schema allows only one of the two).
 * @param source - A reply variant or an intent from the dialogue data.
 */
export function spotifyItemOf(source: {
  spotifyTrackId?: string;
  spotifyAlbumId?: string;
}): SpotifyItem | undefined {
  if (source.spotifyTrackId) return { type: 'track', id: source.spotifyTrackId };
  if (source.spotifyAlbumId) return { type: 'album', id: source.spotifyAlbumId };
  return undefined;
}

/**
 * Spotify's standard player for a track or album, used whenever the oEmbed lookup fails (FR 8.6).
 * @param item - The track or album, from the dialogue data.
 */
export function fallbackSpotifyEmbed(item: SpotifyItem): SpotifyEmbed {
  return {
    src: `https://open.spotify.com/embed/${item.type}/${item.id}`,
    title: item.type === 'album' ? 'Jimi Hendrix album' : 'Jimi Hendrix track',
  };
}

/**
 * Asks Spotify's oEmbed endpoint for a track's or album's player and title (FR 8.6).
 * @param item - The track or album, from the dialogue data.
 * @returns The validated player, or null if Spotify fails, times out or answers with
 * something unexpected (such as a player for a different track).
 */
export async function fetchSpotifyEmbed(item: SpotifyItem): Promise<SpotifyEmbed | null> {
  const expectedSrc = fallbackSpotifyEmbed(item).src;
  const endpoint = new URL('https://open.spotify.com/oembed');
  endpoint.searchParams.set('url', `https://open.spotify.com/${item.type}/${item.id}`);

  try {
    const response = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(1250),
    });
    if (!response.ok) return null;

    const data = SpotifyOEmbedSchema.safeParse(await response.json());
    if (!data.success) return null;

    const { html, title } = data.data;
    const src = html.match(/<iframe\b[^>]*?\s+src\s*=\s*(["'])([^"']+)\1/i)?.[2];
    const embed = SpotifyEmbedSchema.safeParse({ src, title });
    if (embed.success && embed.data.src.split('?')[0] === expectedSrc) return embed.data;
  } catch {
    // A Spotify error or timeout: the caller falls back to the standard player.
  }

  return null;
}

/**
 * Looks up a configured track or album and falls back to Spotify's standard player URL.
 * @param item - The track or album, from the dialogue data.
 */
export async function getSpotifyEmbed(item: SpotifyItem): Promise<SpotifyEmbed> {
  return (await fetchSpotifyEmbed(item)) ?? fallbackSpotifyEmbed(item);
}
